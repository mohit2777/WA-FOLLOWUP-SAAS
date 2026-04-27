import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { checkLoginLockout, recordFailedLogin, clearLoginAttempts } from "@/lib/rate-limit";
import { generateSlug } from "@/lib/utils";
import { createTrialSubscription } from "@/lib/stripe";
import authConfig from "@/lib/auth.config";

const authProviders = [];

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  authProviders.push(
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      allowDangerousEmailAccountLinking: true,
    })
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  events: {
    // Public sign-up is disabled — workspace creation is handled by super admin
    // Google OAuth users who already exist can still sign in
    async createUser({ user }) {
      if (!user.id || !user.name) return;
      const existing = await prisma.workspaceMember.findFirst({
        where: { userId: user.id },
      });
      if (!existing) {
        // Auto-create a workspace for Google OAuth users who were pre-created by admin
        const wsName = `${user.name}'s Workspace`;
        const ws = await prisma.workspace.create({
          data: {
            name: wsName,
            slug: generateSlug(wsName) + "-" + Date.now().toString(36),
            ownerId: user.id,
            members: {
              create: { userId: user.id, role: "OWNER" },
            },
          },
        });
        await createTrialSubscription(ws.id);
      }
    },
  },
  providers: [
    ...authProviders,
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email and password are required");
        }

        const email = (credentials.email as string).toLowerCase().trim();

        // S11: Check account lockout
        const lockout = checkLoginLockout(email);
        if (lockout.locked) {
          const mins = Math.ceil((lockout.remainingMs || 0) / 60000);
          throw new Error(`Account temporarily locked. Try again in ${mins} minutes.`);
        }

        const user = await prisma.user.findUnique({
          where: { email },
          select: { id: true, email: true, name: true, image: true, hashedPassword: true, emailVerified: true, isSuperAdmin: true },
        });

        if (!user || !user.hashedPassword) {
          recordFailedLogin(email);
          throw new Error("Invalid credentials");
        }

        const isValid = await bcrypt.compare(
          credentials.password as string,
          user.hashedPassword
        );

        if (!isValid) {
          recordFailedLogin(email);
          throw new Error("Invalid credentials");
        }

        // Block login if email is not verified (credentials users only)
        if (!user.emailVerified) {
          throw new Error("Please verify your email before signing in. Check your inbox for the verification link.");
        }

        // S11: Clear lockout on successful login
        clearLoginAttempts(email);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          isSuperAdmin: user.isSuperAdmin,
        };
      },
    }),
  ],
});
