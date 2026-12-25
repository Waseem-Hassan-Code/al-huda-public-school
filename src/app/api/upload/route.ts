import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { existsSync } from "fs";
import { bucket, filePath, schoolFolder } from "@/lib/files";

/** Profile pictures: upright, at most 800 px, JPEG quality 82, no camera or GPS details */
async function smaller(buffer: Buffer): Promise<{ buffer: Buffer; ext: string; mime: string } | null> {
  try {
    const sharp = (await import("sharp")).default;
    const out = await sharp(buffer, { failOn: "none" })
      .rotate()
      .resize({ width: 800, height: 800, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    return { buffer: out, ext: "jpg", mime: "image/jpeg" };
  } catch {
    return null;
  }
}

// POST - Upload image
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File;
    const type = formData.get("type") as string; // 'student', 'teacher', 'user'

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Validate file type
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        {
          error:
            "Invalid file type. Only JPEG, PNG, WebP, and GIF are allowed.",
        },
        { status: 400 }
      );
    }

    // Validate file size (max 5MB)
    const maxSize = 5 * 1024 * 1024; // 5MB
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: "File too large. Maximum size is 5MB." },
        { status: 400 }
      );
    }

    const kind = (type || "misc").toLowerCase().replace(/[^a-z-]/g, "") || "misc";

    // Online bucket (S3_* in .env): the school's own folder, made smaller first
    const store = bucket();
    if (store) {
      const folder = await schoolFolder();
      if (!folder) return NextResponse.json({ error: "Sign in with your school first" }, { status: 400 });
      const raw = Buffer.from(await file.arrayBuffer());
      const small = (await smaller(raw)) ?? { buffer: raw, ext: (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, ""), mime: file.type };
      const key = `${folder}${kind}/${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${small.ext}`;
      try {
        await store.put(key, small.buffer, small.mime);
      } catch (e) {
        console.error("Upload to online storage failed:", e);
        return NextResponse.json({ error: "Could not save the picture online. Try again." }, { status: 502 });
      }
      return NextResponse.json({ success: true, path: filePath(key), filename: key.split("/").pop() });
    }

    // Create upload directory based on type
    const uploadDir = path.join(
      process.cwd(),
      "public",
      "uploads",
      type || "misc"
    );

    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true });
    }

    // Generate unique filename
    const timestamp = Date.now();
    const randomStr = Math.random().toString(36).substring(2, 8);
    const ext = file.name.split(".").pop() || "jpg";
    const filename = `${timestamp}-${randomStr}.${ext}`;
    const filepath = path.join(uploadDir, filename);

    // Convert file to buffer and save
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    await writeFile(filepath, buffer);

    // Return the relative path that can be stored in DB
    const relativePath = `/uploads/${type || "misc"}/${filename}`;

    return NextResponse.json({
      success: true,
      path: relativePath,
      filename,
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload file" },
      { status: 500 }
    );
  }
}
