import React from "react";
import Link from "next/link";
import { Navbar } from "../../components/Navbar";
import { Footer } from "../../components/Footer";
import { ServerIcon, ShieldIcon, CheckIcon, ArrowRightIcon } from "@repo/ui/auth";

export default function ServicesPage() {
  const services = [
    {
      title: "Cloud Web Hosting",
      badge: "High Performance",
      description:
        "High-density cloud hosting nodes with LiteSpeed caching, automatic SSL certificates, and sub-second page loads.",
      features: [
        "Instant cPanel account provisioning",
        "Free automatic SSL certificates",
        "NVMe PCIe Gen4 storage clusters",
        "Automated daily backup snapshots",
        "DDoS protection up to 3.2 Tbps",
      ],
      price: "From $9.99/mo",
    },
    {
      title: "Dedicated & Virtual Compute",
      badge: "Root Access",
      description:
        "High-throughput virtual and bare metal compute nodes optimized for intensive database and backend workloads.",
      features: [
        "Dedicated vCPU & RAM allocation",
        "Full root SSH and terminal console",
        "Custom ISO and kernel deployment",
        "Private virtual network peering",
        "Proactive server health monitoring",
      ],
      price: "From $49.99/mo",
    },
    {
      title: "WHM & cPanel Reseller Solutions",
      badge: "White-Label Ready",
      description:
        "Empower agencies and hosting providers to create, brand, and bill customer accounts autonomously with WHM.",
      features: [
        "Multi-tier WebHost Manager (WHM)",
        "Automated recurring client billing",
        "Custom private nameservers",
        "Overselling enabled options",
        "Integrated client ticketing & live chat",
      ],
      price: "From $39.99/mo",
    },
    {
      title: "Enterprise Disaster Recovery",
      badge: "Zero Data Loss",
      description:
        "Multi-region data replication and continuous snapshot backups with one-click restore and failover capability.",
      features: [
        "Immutable ransomware protection",
        "Off-site encrypted object storage",
        "Point-in-time recovery to the second",
        "Automated disaster recovery testing",
        "99.999% durability SLA guarantee",
      ],
      price: "Custom Enterprise",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF]">
      <Navbar />

      <main className="flex-1">
        {/* Header */}
        <section className="py-16 lg:py-24 bg-gray-50 border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center max-w-3xl">
            <span className="text-xs font-mono uppercase tracking-widest text-[#F57E20] font-semibold">
              Infrastructure Services
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#323D41] mt-3">
              Cloud Solutions Engineered for Reliability
            </h1>
            <p className="mt-4 text-base text-gray-600 leading-relaxed">
              Explore our complete suite of cloud web hosting, compute nodes, reseller platforms,
              and enterprise infrastructure orchestration.
            </p>
          </div>
        </section>

        {/* Services List */}
        <section className="py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {services.map((svc) => (
                <div
                  key={svc.title}
                  className="p-8 rounded-xl border border-gray-200 hover:border-[#F57E20]/40 transition-all flex flex-col justify-between bg-white shadow-xs"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-gray-100 text-[#323D41]">
                        {svc.badge}
                      </span>
                      <span className="text-sm font-semibold text-[#F57E20] font-mono">
                        {svc.price}
                      </span>
                    </div>

                    <h2 className="text-xl font-bold text-[#323D41] mb-2">
                      {svc.title}
                    </h2>
                    <p className="text-sm text-gray-600 leading-relaxed mb-6">
                      {svc.description}
                    </p>

                    <ul className="space-y-2.5 text-xs text-gray-600 mb-8 border-t border-gray-100 pt-4">
                      {svc.features.map((feat) => (
                        <li key={feat} className="flex items-center gap-2">
                          <CheckIcon size={14} className="text-[#F57E20]" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href="/register"
                    className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold text-center text-white bg-[#323D41] hover:bg-[#262E31] transition flex items-center justify-center gap-2"
                  >
                    <span>Configure &amp; Deploy</span>
                    <ArrowRightIcon size={14} />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
