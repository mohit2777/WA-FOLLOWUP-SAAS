import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-4 py-16">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-black mb-8">
          <ArrowLeft className="w-4 h-4" /> Back to Login
        </Link>

        <h1 className="text-3xl font-bold mb-2">Privacy Policy</h1>
        <p className="text-gray-500 mb-8">Last updated: {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p>

        <div className="prose prose-gray max-w-none space-y-6">
          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">1. Information We Collect</h2>
            <p className="text-gray-600 leading-relaxed">
              We collect: (a) admin and operator account information; (b) lead data you import or create; (c) conversation logs from WhatsApp and AI calls; (d) usage data and analytics; (e) client configuration data needed to operate integrations.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">2. How We Use Your Data</h2>
            <p className="text-gray-600 leading-relaxed">
              We use your data to: (a) provide and improve the Service; (b) send follow-up sequences and AI calls on your behalf; (c) communicate service updates; (d) generate anonymized analytics; (e) operate connected providers such as WhatsApp, Vapi, CRM, and calendar systems.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">3. Data Storage and Security</h2>
            <p className="text-gray-600 leading-relaxed">
              Data is stored in secure databases with encryption at rest. Passwords are hashed with bcrypt. API tokens and webhook secrets are stored securely. We implement rate limiting, audit logging, and access controls.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">4. Third-Party Services</h2>
            <p className="text-gray-600 leading-relaxed">
              We integrate with: (a) WhatsApp Business API for messaging; (b) Vapi for voice calls; (c) LLM providers such as OpenAI, Anthropic, or Google for AI behavior; (d) CRM and calendar providers when enabled. Each operates under their own privacy policies.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">5. Data Sharing</h2>
            <p className="text-gray-600 leading-relaxed">
              We do not sell your data. We share data only with: (a) service providers necessary to operate the platform; (b) when required by law; (c) with your explicit consent.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">6. Data Retention</h2>
            <p className="text-gray-600 leading-relaxed">
              We retain your data for as long as the workspace remains active. When a workspace is deleted by the platform admin, associated data is removed according to operational retention rules.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">7. Your Rights</h2>
            <p className="text-gray-600 leading-relaxed">
              You have the right to: (a) access your data via the data export feature; (b) correct inaccurate data; (c) request workspace deletion through the platform admin; (d) export your data in a portable format (CSV/JSON).
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">8. Cookies</h2>
            <p className="text-gray-600 leading-relaxed">
              We use essential cookies for authentication and session management. We do not use third-party tracking cookies.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">9. Children&apos;s Privacy</h2>
            <p className="text-gray-600 leading-relaxed">
              The Service is not intended for users under 18 years of age. We do not knowingly collect data from children.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">10. Changes to This Policy</h2>
            <p className="text-gray-600 leading-relaxed">
              We may update this policy from time to time. We will notify you of significant changes via email or in-app notification.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">11. Contact</h2>
            <p className="text-gray-600 leading-relaxed">
              For privacy inquiries or to exercise your data rights, please contact us at the email address provided in your account settings.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
