import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-4 py-16">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-black mb-8">
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </Link>

        <h1 className="text-3xl font-bold mb-2">Terms of Service</h1>
        <p className="text-gray-500 mb-8">Last updated: {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p>

        <div className="prose prose-gray max-w-none space-y-6">
          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">1. Acceptance of Terms</h2>
            <p className="text-gray-600 leading-relaxed">
              By accessing or using LeadFlow AI (&quot;the Service&quot;), you agree to be bound by these Terms of Service. If you do not agree, do not use the Service.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">2. Description of Service</h2>
            <p className="text-gray-600 leading-relaxed">
              LeadFlow AI provides AI-powered lead qualification via WhatsApp, automated follow-up sequences, and AI calling to book meetings. The Service is provided &quot;as is&quot; and may be updated or modified at any time.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">3. User Accounts</h2>
            <p className="text-gray-600 leading-relaxed">
              You are responsible for maintaining the confidentiality of your account credentials. You must provide accurate information when creating an account. You are responsible for all activities under your account.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">4. Acceptable Use</h2>
            <p className="text-gray-600 leading-relaxed">
              You agree not to: (a) use the Service for spam or unsolicited messaging; (b) violate any applicable laws, including WhatsApp&apos;s terms of service; (c) attempt to reverse engineer the Service; (d) interfere with the Service&apos;s operation.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">5. Billing and Payment</h2>
            <p className="text-gray-600 leading-relaxed">
              Paid plans are billed on a recurring basis. You can cancel at any time; access continues until the end of the billing period. Refunds are provided at our discretion. All fees are in USD.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">6. Data and Privacy</h2>
            <p className="text-gray-600 leading-relaxed">
              Your use of the Service is subject to our <Link href="/privacy" className="text-black underline">Privacy Policy</Link>. You retain ownership of your data. We process data as described in our privacy policy.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">7. Limitation of Liability</h2>
            <p className="text-gray-600 leading-relaxed">
              To the maximum extent permitted by law, LeadFlow AI shall not be liable for any indirect, incidental, or consequential damages arising from your use of the Service.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">8. Termination</h2>
            <p className="text-gray-600 leading-relaxed">
              We reserve the right to suspend or terminate your account for violation of these terms. You may delete your account at any time through the dashboard settings.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">9. Changes to Terms</h2>
            <p className="text-gray-600 leading-relaxed">
              We may update these terms from time to time. Continued use of the Service constitutes acceptance of updated terms.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mt-8 mb-3">10. Contact</h2>
            <p className="text-gray-600 leading-relaxed">
              For questions about these terms, please contact us at the email address provided in your account settings.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
