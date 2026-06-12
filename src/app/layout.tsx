import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "sonner";

export const metadata: Metadata = {
  title: "LeadFlow AI — Passive income generator, riding the AI era",
  description:
    "Qualify leads via WhatsApp, automate follow-ups, and book meetings with AI-powered calls. A true passive income generator, riding the AI era.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        {children}
        <Toaster position="top-right" richColors />
      </body>
    </html>
  );
}
