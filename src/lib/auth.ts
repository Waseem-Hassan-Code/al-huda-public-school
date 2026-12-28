import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma as sharedPrisma } from "./prisma";
import { MULTI_SCHOOL, clientFor, findSchool, schoolClosed } from "./tenant";
import bcrypt from "bcryptjs";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        /** Every school online (MULTI_SCHOOL=1): the school code, e.g. AHPS */
        school: { label: "School code", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Invalid credentials");
        }

        // Online for every school: the password is checked in that school's own database
        let prisma = sharedPrisma;
        let school: { code: string; name: string } | null = null;
        if (MULTI_SCHOOL) {
          const found = credentials.school ? await findSchool(credentials.school) : null;
          if (!found) throw new Error("School code not found");
          if (schoolClosed(found)) throw new Error("This school's account is closed. Contact Campusly.");
          prisma = clientFor(found.coreDb);
          school = { code: found.code, name: found.name };
        }

        const user = await prisma.user.findFirst({
          where: {
            OR: [{ email: credentials.email }, { username: credentials.email }],
          },
          include: {
            permissions: true,
            teacher: true,
          },
        });

        if (!user || !user.isActive) {
          throw new Error("Invalid credentials or account is inactive");
        }

        const isPasswordValid = await bcrypt.compare(
          credentials.password,
          user.password
        );

        if (!isPasswordValid) {
          throw new Error("Invalid credentials");
        }

        // Update last login
        await prisma.user.update({
          where: { id: user.id },
          data: { lastLogin: new Date() },
        });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          avatar: user.avatar,
          teacherId: user.teacher?.id,
          permissions: user.permissions.map(
            (p: { permission: string }) => p.permission
          ),
          ...(school ? { schoolCode: school.code, schoolName: school.name } : {}),
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
        token.avatar = (user as any).avatar;
        token.teacherId = (user as any).teacherId;
        token.permissions = (user as any).permissions;
        // The school of this sign-in (every school online): picks the database on each request
        if ((user as any).schoolCode) {
          token.schoolCode = (user as any).schoolCode;
          token.schoolName = (user as any).schoolName;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
        (session.user as any).avatar = token.avatar;
        (session.user as any).teacherId = token.teacherId;
        (session.user as any).permissions = token.permissions;
        if (token.schoolCode) {
          (session.user as any).schoolCode = token.schoolCode;
          (session.user as any).schoolName = token.schoolName;
        }
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
    // The desktop app is the school office's own computer: stay signed in for 30 days
    // (counted from the last use, so a computer used every day never asks again).
    // The website, which can be opened anywhere, keeps 24 hours.
    maxAge: process.env.DESKTOP_APP ? 30 * 24 * 60 * 60 : 24 * 60 * 60,
  },
  secret: process.env.NEXTAUTH_SECRET,
};
