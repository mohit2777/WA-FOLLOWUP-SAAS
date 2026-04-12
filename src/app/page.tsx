import Link from "next/link";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  MessageSquare,
  Phone,
  Zap,
  BarChart3,
  Users,
  Shield,
  ArrowRight,
  Check,
  Star,
  Crown,
  Building2,
} from "lucide-react";

export default async function HomePage() {
  const session = await auth();
  if (session) redirect("/dashboard");

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <nav className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="w-6 h-6" />
            <span className="text-xl font-bold">LeadFlow AI</span>
          </div>
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-sm text-gray-600 hover:text-black transition-colors">Features</a>
            <a href="#pricing" className="text-sm text-gray-600 hover:text-black transition-colors">Pricing</a>
            <a href="#how-it-works" className="text-sm text-gray-600 hover:text-black transition-colors">How it Works</a>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm text-gray-600 hover:text-black transition-colors px-4 py-2">
              Sign In
            </Link>
            <Link href="/register" className="text-sm bg-black text-white px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors">
              Start Free Trial
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-24 text-center">
        <div className="inline-flex items-center gap-2 bg-gray-100 px-4 py-2 rounded-full text-sm mb-8">
          <Zap className="w-4 h-4" />
          AI-powered lead qualification & follow-up
        </div>
        <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-gray-900 max-w-4xl mx-auto leading-tight">
          Turn WhatsApp leads into
          <span className="bg-gradient-to-r from-gray-900 to-gray-500 bg-clip-text text-transparent"> booked meetings</span>
        </h1>
        <p className="mt-6 text-lg sm:text-xl text-gray-600 max-w-2xl mx-auto leading-relaxed">
          Qualify leads via WhatsApp chat, automate intelligent follow-up sequences, and let AI make the calls to book meetings — all on autopilot.
        </p>
        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link href="/register" className="w-full sm:w-auto flex items-center justify-center gap-2 bg-black text-white px-8 py-3.5 rounded-lg text-base font-medium hover:bg-gray-800 transition-colors">
            Start Free Trial <ArrowRight className="w-4 h-4" />
          </Link>
          <a href="#how-it-works" className="w-full sm:w-auto flex items-center justify-center gap-2 border border-gray-300 px-8 py-3.5 rounded-lg text-base font-medium hover:bg-gray-50 transition-colors">
            See How It Works
          </a>
        </div>
        <p className="mt-4 text-sm text-gray-400">No credit card required. 50 free leads included.</p>
      </section>

      {/* Features */}
      <section id="features" className="bg-gray-50 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900">Everything you need to convert leads</h2>
            <p className="mt-4 text-lg text-gray-600 max-w-2xl mx-auto">
              From first contact to booked meeting — fully automated with AI.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[
              { icon: MessageSquare, title: "WhatsApp AI Chat", desc: "Instantly qualify leads through natural WhatsApp conversations powered by AI. Understands context, asks the right questions." },
              { icon: Phone, title: "AI Phone Calls", desc: "When leads are qualified, AI makes personalized calls to book meetings. Natural voice, real conversations." },
              { icon: Zap, title: "Smart Sequences", desc: "Build visual follow-up sequences with conditional logic. Auto-trigger based on lead behavior and status." },
              { icon: BarChart3, title: "Analytics Dashboard", desc: "Track qualification rates, response times, conversion funnels, and team performance in real-time." },
              { icon: Users, title: "Team Collaboration", desc: "Invite your team with role-based access. Shared leads, sequences, and knowledge bases." },
              { icon: Shield, title: "CRM Integration", desc: "Sync qualified leads to HubSpot, Salesforce, LeadSquared, and more. Two-way sync supported." },
            ].map((feature, i) => (
              <div key={i} className="bg-white rounded-xl p-6 border hover:shadow-lg transition-shadow">
                <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center mb-4">
                  <feature.icon className="w-5 h-5 text-gray-800" />
                </div>
                <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
                <p className="text-gray-600 text-sm leading-relaxed">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900">How it works</h2>
            <p className="mt-4 text-lg text-gray-600">Three simple steps to automated lead conversion</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {[
              { step: "01", title: "Connect WhatsApp", desc: "Link your WhatsApp Business number and upload your knowledge base. AI learns your product in minutes." },
              { step: "02", title: "Leads Come In", desc: "When someone messages you, AI qualifies them with smart questions. Scored and categorized automatically." },
              { step: "03", title: "AI Books Meetings", desc: "Qualified leads get a personalized AI call. Natural conversation, calendar check, meeting booked." },
            ].map((item, i) => (
              <div key={i} className="text-center">
                <div className="w-12 h-12 bg-black text-white rounded-full flex items-center justify-center text-sm font-bold mx-auto mb-6">
                  {item.step}
                </div>
                <h3 className="text-xl font-semibold mb-3">{item.title}</h3>
                <p className="text-gray-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="bg-gray-50 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900">Simple, transparent pricing</h2>
            <p className="mt-4 text-lg text-gray-600">Start with a 14-day free trial, upgrade when you&apos;re ready</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
            {[
              { name: "14-Day Trial", price: 0, icon: Zap, features: ["500 leads", "10 sequences", "100 AI calls/month", "1,000 WhatsApp msgs/month", "3 team members", "All features included"], popular: false, cta: "Start Free Trial" },
              { name: "Growth", price: 99, icon: Star, features: ["1,000 leads", "20 sequences", "250 AI calls/month", "5,000 WhatsApp msgs/month", "5 team members", "2 phone numbers", "CRM integration", "Priority support"], popular: false, cta: "Start Free Trial" },
              { name: "Professional", price: 199, icon: Crown, features: ["10,000 leads", "100 sequences", "1,000 AI calls/month", "25K WhatsApp msgs/month", "15 team members", "5 phone numbers", "API access", "Advanced analytics"], popular: true, cta: "Start Free Trial" },
              { name: "Enterprise", price: 499, icon: Building2, features: ["Unlimited leads", "Unlimited sequences", "Unlimited AI calls", "Unlimited WhatsApp msgs", "Unlimited team members", "20 phone numbers", "Dedicated support", "Custom onboarding"], popular: false, cta: "Start Free Trial" },
            ].map((plan, i) => (
              <div key={i} className={`relative bg-white rounded-xl p-6 flex flex-col ${plan.popular ? "border-2 border-black ring-1 ring-black" : "border border-gray-200"}`}>
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                    <span className="bg-black text-white text-xs font-medium px-3 py-1 rounded-full">Most Popular</span>
                  </div>
                )}
                <div className="flex items-center gap-2 mb-4">
                  <plan.icon className="w-5 h-5" />
                  <h3 className="text-lg font-semibold">{plan.name}</h3>
                </div>
                <div className="mb-6">
                  <span className="text-4xl font-bold">${plan.price}</span>
                  {plan.price > 0 && <span className="text-gray-500 text-sm">/month</span>}
                </div>
                <ul className="space-y-2.5 mb-8 flex-1">
                  {plan.features.map((f, j) => (
                    <li key={j} className="flex items-start gap-2 text-sm">
                      <Check className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/register"
                  className={`w-full py-2.5 px-4 rounded-lg text-sm font-medium text-center transition-colors ${
                    plan.popular
                      ? "bg-black text-white hover:bg-gray-800"
                      : "border border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  {plan.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-6">
            Ready to automate your lead follow-up?
          </h2>
          <p className="text-lg text-gray-600 mb-10 max-w-2xl mx-auto">
            Join businesses that are converting more leads with AI-powered WhatsApp qualification and automated calling.
          </p>
          <Link href="/register" className="inline-flex items-center gap-2 bg-black text-white px-8 py-3.5 rounded-lg text-base font-medium hover:bg-gray-800 transition-colors">
            Start Free Trial <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-gray-50 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5" />
              <span className="font-bold">LeadFlow AI</span>
            </div>
            <div className="flex items-center gap-6 text-sm text-gray-500">
              <Link href="/terms" className="hover:text-black transition-colors">Terms of Service</Link>
              <Link href="/privacy" className="hover:text-black transition-colors">Privacy Policy</Link>
              <span>&copy; {new Date().getFullYear()} LeadFlow AI. All rights reserved.</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
