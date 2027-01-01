import { NextRequest, NextResponse } from "next/server";
import { queueSms, smsStatus } from "@/lib/sms-cloud";
import { smsBackupReady } from "@/lib/sms-backup";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { logTransaction } from "@/lib/transaction-log";

// GET - Fetch message history
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, Permission.VIEW_STUDENTS)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const type = searchParams.get("type"); // WHATSAPP or SMS
    const studentId = searchParams.get("studentId");

    const skip = (page - 1) * limit;

    const where: any = {};
    if (type) where.type = type;
    if (studentId) where.studentId = studentId;

    const [messages, total] = await Promise.all([
      prisma.message.findMany({
        where,
        include: {
          student: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              registrationNo: true,
              class: { select: { name: true } },
              section: { select: { name: true } },
            },
          },
          sentBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.message.count({ where }),
    ]);

    return NextResponse.json({
      data: messages,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Messaging GET Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch messages" },
      { status: 500 }
    );
  }
}

// POST - Send messages
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, Permission.SEND_MESSAGES)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { type, content, templateName, recipients } = body;

    if (!type || !content || !recipients || recipients.length === 0) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Get messaging settings
    const settings = await prisma.messagingSettings.findUnique({
      where: { id: "default" },
    });

    if (
      type === "WHATSAPP" &&
      (!settings?.whatsappEnabled || !settings?.whatsappNumber)
    ) {
      return NextResponse.json(
        {
          error: "WhatsApp is not configured. Please configure it in settings.",
        },
        { status: 400 }
      );
    }

    if (type === "SMS" && !settings?.smsEnabled) {
      return NextResponse.json(
        { error: "SMS is turned off. Turn it on in Messaging settings." },
        { status: 400 }
      );
    }

    // SMS goes through the school's phone (Campusly SMS app): one must be linked
    if (type === "SMS") {
      let phones = 0;
      try {
        phones = (await smsStatus()).phones.length;
        } catch (e: any) {
          if (!(e.status >= 500 && await smsBackupReady().catch(() => false))) {
            return NextResponse.json({ error: e.message || "The SMS service could not be reached" }, { status: e.status ?? 503 });
          }
          phones = 1;
      }
      if (!phones) {
        return NextResponse.json(
          { error: "No SMS phone is linked yet. Link the school's phone under SMS on this page first." },
          { status: 400 }
        );
      }
    }

    // Create a message record for one recipient and send it
    const sendOne = async (recipient: any) => {
        // Parent's number first; the student's own number as a last resort
        const phone =
          type === "WHATSAPP"
            ? recipient.guardianWhatsapp || recipient.guardianPhone || recipient.studentPhone
            : recipient.guardianPhone || recipient.guardianWhatsapp || recipient.studentPhone;
        // The page personalises the text per parent (student name etc.)
        const text: string = recipient.personalizedMessage || content;

        // Create message record
        const message = await prisma.message.create({
          data: {
            type,
            content: text,
            templateName,
            studentId: recipient.studentId,
            recipientName: recipient.guardianName,
            recipientPhone: phone,
            status: "PENDING",
            sentById: session.user.id,
          },
        });

        // Send via WhatsApp API
        if (type === "WHATSAPP") {
          try {
            const sendResult = await sendWhatsAppMessage(
              phone,
              text,
              settings?.whatsappApiKey || ""
            );

            await prisma.message.update({
              where: { id: message.id },
              data: {
                status: sendResult.success ? "SENT" : "FAILED",
                externalId: sendResult.messageId,
                errorMessage: sendResult.error,
                sentAt: sendResult.success ? new Date() : null,
              },
            });

            return {
              studentId: recipient.studentId,
              success: sendResult.success,
              error: sendResult.error,
            };
          } catch (error: any) {
            await prisma.message.update({
              where: { id: message.id },
              data: {
                status: "FAILED",
                errorMessage: error.message,
              },
            });
            return {
              studentId: recipient.studentId,
              success: false,
              error: error.message,
            };
          }
        }
        return { studentId: recipient.studentId, success: false, error: "Unknown type" };
    };

    // WhatsApp in parallel; SMS all queued at once for the school's phone, which sends
    // them one by one and reports back (the Messaging page shows how they go)
    const results: any[] = [];
    let queued = 0;
    let backup = false;
    if (type === "SMS") {
      const prepared: { messageId: string; studentId: string; phone: string; text: string; name: string }[] = [];
      for (const recipient of recipients) {
        const phone = recipient.guardianPhone || recipient.guardianWhatsapp || recipient.studentPhone || "";
        const text: string = recipient.personalizedMessage || content;
        const m = await prisma.message.create({
          data: {
            type,
            content: text,
            templateName,
            studentId: recipient.studentId,
            recipientName: recipient.guardianName,
            recipientPhone: phone,
            status: phone ? "PENDING" : "FAILED",
            errorMessage: phone ? null : "No guardian phone number",
            sentById: session.user.id,
          },
        });
        if (phone) {
          // Persist the ID before contacting the API so an interrupted response
          // can be reconciled against the same message.
          await prisma.message.update({ where: { id: m.id }, data: { externalId: m.id } });
          prepared.push({ messageId: m.id, studentId: recipient.studentId, phone, text, name: recipient.guardianName });
        }
        else results.push({ studentId: recipient.studentId, success: false, error: "No guardian phone number" });
      }
      if (prepared.length) {
        try {
          const r = await queueSms(
            session,
            prepared.map((p) => ({ id: p.messageId, to: p.phone, body: p.text, name: p.name, ref: p.messageId }))
          );
          queued = r.queued;
          backup = !!r.backup;
          for (const q of r.results) {
            const p = prepared.find((x) => x.messageId === q.ref);
            if (!p) continue;
            await prisma.message.update({
              where: { id: p.messageId },
              data: q.status === "QUEUED" ? { externalId: q.id } : { externalId: q.id, status: "FAILED", errorMessage: q.error || "Not sent" },
            });
            results.push({ studentId: p.studentId, success: q.status === "QUEUED", error: q.error });
          }
        } catch (e: any) {
          // A timeout can occur after the API accepted the batch. Keep
          // uncertain messages pending until their IDs can be reconciled.
          if (e.status >= 400 && e.status < 500) {
            await prisma.message.updateMany({
              where: { id: { in: prepared.map((p) => p.messageId) } },
              data: { status: "FAILED", errorMessage: e.message || "The SMS request was rejected" },
            });
          }
          return NextResponse.json({ error: e.message || "The SMS service could not be reached" }, { status: 503 });
        }
      }
    } else {
      results.push(...(await Promise.all(recipients.map(sendOne))));
    }

    const successCount = results.filter((r) => r.success).length;
    const failCount = results.filter((r) => !r.success).length;

    // Log the transaction
    await logTransaction({
      action: "CREATE",
      entityType: "MESSAGE",
      entityId: "bulk",
      userId: session.user.id,
      details: {
        type,
        templateName,
        recipientCount: recipients.length,
        successCount,
        failCount,
      },
    });

    return NextResponse.json({
      message:
        type === "SMS"
          ? backup
            ? `Server not reachable: sending through the backup connection. ${queued} SMS queued.`
            : `${queued} SMS sent to the school phone${failCount ? `, ${failCount} could not be sent (no or wrong number)` : ""}. They go out one by one.`
          : `Sent ${successCount} messages successfully. ${failCount} failed.`,
      results,
    });
  } catch (error) {
    console.error("Messaging POST Error:", error);
    return NextResponse.json(
      { error: "Failed to send messages" },
      { status: 500 }
    );
  }
}

// WhatsApp message sending using free API (CallMeBot or similar)
async function sendWhatsAppMessage(
  phone: string,
  message: string,
  apiKey: string
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    // Clean phone number - remove spaces and ensure country code
    let cleanPhone = phone.replace(/\s+/g, "").replace(/^0/, "92");
    if (!cleanPhone.startsWith("+")) {
      cleanPhone = "+" + cleanPhone;
    }

    // Using CallMeBot free WhatsApp API
    // User needs to register their number first at: https://www.callmebot.com/blog/free-api-whatsapp-messages/
    const encodedMessage = encodeURIComponent(message);
    const url = `https://api.callmebot.com/whatsapp.php?phone=${cleanPhone}&text=${encodedMessage}&apikey=${apiKey}`;

    const response = await fetch(url, {
      method: "GET",
    });

    if (response.ok) {
      const text = await response.text();
      if (text.includes("Message queued") || text.includes("sent")) {
        return { success: true, messageId: `CMB-${Date.now()}` };
      }
      return { success: false, error: text };
    }

    return { success: false, error: `HTTP ${response.status}` };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
