import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/db";
import authConfig from "@/lib/auth.config";
import {
  ensureAdminUser,
  getAdminDisplayName,
  getAdminLoginId,
  getAdminPassword,
} from "@/lib/admin-user";
import {
  checkLoginLockout,
  clearLoginAttempts,
  recordFailedLogin,
} from "@/lib/rate-limit";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        loginId: { label: "User ID", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.loginId || !credentials?.password) {
          throw new Error("User ID and password are required");
        }

        const configuredLoginId = getAdminLoginId();
        const configuredPassword = getAdminPassword();

        if (!configuredLoginId || !configuredPassword) {
          throw new Error("Admin login is not configured on this deployment");
        }

        const submittedLoginId = String(credentials.loginId).trim();
        const submittedPassword = String(credentials.password);
        const normalizedLoginId = submittedLoginId.toLowerCase();

        const lockout = await checkLoginLockout(normalizedLoginId);
        if (lockout.locked) {
          throw new Error("Too many failed attempts. Please try again later.");
        }

        if (
          submittedLoginId !== configuredLoginId ||
          submittedPassword !== configuredPassword
        ) {
          const dbUser = await prisma.user.findFirst({
            where: {
              OR: [
                { loginId: normalizedLoginId },
                { email: normalizedLoginId },
              ],
            },
            select: {
              id: true,
              email: true,
              name: true,
              hashedPassword: true,
              isSuperAdmin: true,
            },
          });

          if (!dbUser?.hashedPassword) {
            await recordFailedLogin(normalizedLoginId);
            throw new Error("Invalid credentials");
          }

          const isValidPassword = await bcrypt.compare(
            submittedPassword,
            dbUser.hashedPassword
          );

          if (!isValidPassword) {
            await recordFailedLogin(normalizedLoginId);
            throw new Error("Invalid credentials");
          }

          await clearLoginAttempts(normalizedLoginId);

          return {
            id: dbUser.id,
            email: dbUser.email,
            name: dbUser.name || dbUser.email,
            isSuperAdmin: dbUser.isSuperAdmin,
          };
        }

        const adminUser = await ensureAdminUser();
        await clearLoginAttempts(normalizedLoginId);

        return {
          id: adminUser.id,
          email: adminUser.email,
          name: adminUser.name || getAdminDisplayName(),
          isSuperAdmin: true,
        };
      },
    }),
  ],
});
