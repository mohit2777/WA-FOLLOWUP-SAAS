import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/db";
import authConfig from "@/lib/auth.config";
import {
  ensureAdminUser,
  getAdminDisplayName,
  getAdminLoginId,
  getAdminPassword,
} from "@/lib/admin-user";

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

        if (
          submittedLoginId !== configuredLoginId ||
          submittedPassword !== configuredPassword
        ) {
          throw new Error("Invalid credentials");
        }

        const adminUser = await ensureAdminUser();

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
