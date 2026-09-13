"use client";

import React, { useState } from "react";
import { Navbar } from "../../components/Navbar";
import { Footer } from "../../components/Footer";
import { MailIcon, ArrowRightIcon, CheckCircle2Icon } from "@repo/ui/auth";

export default function ContactUsPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("sales");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !message) return;
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF]">
      <Navbar />

      <main className="flex-1">
        {/* Header */}
        <section className="py-16 lg:py-24 bg-gray-50 border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center max-w-3xl">
            <span className="text-xs font-mono uppercase tracking-widest text-[#F57E20] font-semibold">
              Get in Touch
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#323D41] mt-3">
              Talk with Our Infrastructure Specialists
            </h1>
            <p className="mt-4 text-base text-gray-600 leading-relaxed">
              Have questions about high-volume WHM reseller plans, enterprise clusters, or billing APIs?
              We are here to assist.
            </p>
          </div>
        </section>

        {/* Content */}
        <section className="py-20">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
              {/* Contact Information */}
              <div className="space-y-8">
                <div>
                  <h2 className="text-xl font-bold text-[#323D41]">
                    Enterprise Sales &amp; Technical Support
                  </h2>
                  <p className="text-sm text-gray-600 mt-2 leading-relaxed">
                    Our technical support team is available 24/7 for critical infrastructure outages,
                    migration inquiries, and architecture planning.
                  </p>
                </div>

                <div className="space-y-4 text-xs font-mono text-gray-600">
                  <div className="p-4 rounded-lg bg-gray-50 border border-gray-100 space-y-1">
                    <span className="text-[#323D41] font-bold block">Sales &amp; Provisioning Inquiries</span>
                    <span className="text-[#F57E20]">sales@cloudhost.internal</span>
                  </div>

                  <div className="p-4 rounded-lg bg-gray-50 border border-gray-100 space-y-1">
                    <span className="text-[#323D41] font-bold block">24/7 Urgent NOC &amp; Escalations</span>
                    <span className="text-[#F57E20]">noc-support@cloudhost.internal</span>
                  </div>

                  <div className="p-4 rounded-lg bg-gray-50 border border-gray-100 space-y-1">
                    <span className="text-[#323D41] font-bold block">Primary Datacenter Regions</span>
                    <span className="text-gray-500">US-East (N. Virginia), US-West (Oregon), EU-Central (Frankfurt), AP-East (Tokyo)</span>
                  </div>
                </div>
              </div>

              {/* Contact Form */}
              <div className="p-8 rounded-xl border border-gray-200 shadow-xs bg-white">
                {submitted ? (
                  <div className="text-center py-8 space-y-4">
                    <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                      <CheckCircle2Icon size={24} />
                    </div>
                    <h3 className="text-lg font-bold text-[#323D41]">Message Sent</h3>
                    <p className="text-xs text-gray-500 max-w-xs mx-auto">
                      Thank you for contacting CloudHost. An infrastructure engineer will respond within 1 business hour.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#323D41] uppercase tracking-wider mb-1">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Sarah Connor"
                        className="w-full h-10 px-3 text-xs rounded-lg border border-gray-200 focus:border-[#F57E20] focus:ring-2 focus:ring-[#F57E20]/20 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#323D41] uppercase tracking-wider mb-1">
                        Work Email *
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="sarah@company.com"
                        className="w-full h-10 px-3 text-xs rounded-lg border border-gray-200 focus:border-[#F57E20] focus:ring-2 focus:ring-[#F57E20]/20 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#323D41] uppercase tracking-wider mb-1">
                        Inquiry Topic
                      </label>
                      <select
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className="w-full h-10 px-3 text-xs rounded-lg border border-gray-200 focus:border-[#F57E20] focus:ring-2 focus:ring-[#F57E20]/20 outline-none bg-white"
                      >
                        <option value="sales">Enterprise &amp; Reseller Sales</option>
                        <option value="technical">Technical Support / Migration</option>
                        <option value="billing">Billing &amp; Invoices</option>
                        <option value="other">Other Inquiry</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#323D41] uppercase tracking-wider mb-1">
                        Message *
                      </label>
                      <textarea
                        required
                        rows={4}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Tell us about your infrastructure requirements..."
                        className="w-full p-3 text-xs rounded-lg border border-gray-200 focus:border-[#F57E20] focus:ring-2 focus:ring-[#F57E20]/20 outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full h-10 rounded-lg text-xs font-semibold text-white bg-[#F57E20] hover:bg-[#E06C12] transition flex items-center justify-center gap-2"
                    >
                      <span>Send Inquiry</span>
                      <ArrowRightIcon size={14} />
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
