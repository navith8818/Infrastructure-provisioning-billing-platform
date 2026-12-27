"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Zap,
  CreditCard,
  MessageCircle,
  CheckCircle2,
  Plus,
  Minus,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { HostingProduct } from "@/types/order";

// Radius of the spotlight reveal circle in pixels (matching sample web portal)
const SPOTLIGHT_RADIUS = 260;

// Asset image paths matching Folder_Structure.md and public asset directory
const BG_IMAGE_1 = "/assets/images/Base_Image.jpeg";
const BG_IMAGE_2 = "/assets/images/Reveal_Image.jpeg";
const WORLD_MAP_SVG = "/assets/maps/World_map_blank_without_borders.svg";

/**
 * Custom viewport detection hook for scroll entrance animations.
 */
function useInView(options = {}) {
  const ref = useRef<HTMLDivElement>(null);
  const [isInView, setIsInView] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true);
        }
      },
      { threshold: 0.1, ...options },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return { ref, isInView };
}

/**
 * Spotlight Reveal Layer:
 * Reveals the illuminated Reveal_Image.jpeg directly beneath the mouse cursor
 * using a dynamic radial-gradient mask.
 */
function RevealLayer({
  image,
  cursorX,
  cursorY,
  isVisible,
}: {
  image: string;
  cursorX: number;
  cursorY: number;
  isVisible: boolean;
}) {
  // Always keep the radial mask applied (NEVER switch to "none" while fading out)
  const maskStyle = `radial-gradient(circle ${SPOTLIGHT_RADIUS}px at ${cursorX}px ${cursorY}px, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 45%, rgba(0,0,0,0.3) 70%, transparent 100%)`;

  return (
    <div
      className="absolute inset-0 bg-center bg-cover bg-no-repeat z-30 pointer-events-none transition-opacity duration-200"
      style={{
        backgroundImage: `url(${image})`,
        maskImage: maskStyle,
        WebkitMaskImage: maskStyle,
        opacity: isVisible ? 1 : 0,
      }}
    />
  );
}

/**
 * Hero Section:
 * Full-screen interactive hero with headline, dual-image cursor spotlight,
 * 3 floating glassmorphic feature badges, and conversion card.
 */
function HeroSection() {
  const router = useRouter();
  const heroRef = useRef<HTMLElement>(null);
  const [cursorPos, setCursorPos] = useState({ x: -9999, y: -9999 });
  const [isVisible, setIsVisible] = useState(false);

  const mouse = useRef({ x: -9999, y: -9999 });
  const smooth = useRef({ x: -9999, y: -9999 });
  const activeRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const hideSpotlight = () => {
      activeRef.current = false;
      setIsVisible(false);
    };

    const handleMouseMove = (e: MouseEvent) => {
      const el = heroRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const insideHero =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;

      if (!insideHero) {
        if (activeRef.current) hideSpotlight();
        return;
      }

      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      mouse.current = { x: relX, y: relY };

      if (!activeRef.current) {
        // Snap to entry point so spotlight doesn't jump across the screen
        smooth.current = { x: relX, y: relY };
        setCursorPos({ x: relX, y: relY });
        activeRef.current = true;
        setIsVisible(true);
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseleave", hideSpotlight);
    window.addEventListener("blur", hideSpotlight);

    const update = () => {
      if (activeRef.current) {
        smooth.current.x += (mouse.current.x - smooth.current.x) * 0.12;
        smooth.current.y += (mouse.current.y - smooth.current.y) * 0.12;
        setCursorPos({
          x: smooth.current.x,
          y: smooth.current.y,
        });
      }
      rafRef.current = requestAnimationFrame(update);
    };

    rafRef.current = requestAnimationFrame(update);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", hideSpotlight);
      window.removeEventListener("blur", hideSpotlight);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleDeploy = () => {
    router.push("/pricing?type=web");
  };

  return (
    <section
      ref={heroRef}
      className="relative w-full overflow-hidden min-h-screen bg-[#0a0a0a]"
      style={{ height: "100dvh" }}
    >
      {/* Base Server Rack Atmosphere & Base Image with slow zoom animation */}
      <div
        className="absolute inset-0 bg-center bg-cover bg-no-repeat z-10 hero-zoom opacity-80"
        style={{ backgroundImage: `url(${BG_IMAGE_1})` }}
      />

      {/* Dynamic Cursor Spotlight Layer Revealing Illuminated Cables */}
      <RevealLayer
        image={BG_IMAGE_2}
        cursorX={cursorPos.x}
        cursorY={cursorPos.y}
        isVisible={isVisible}
      />

      {/* Center Hero Headline */}
      <div className="absolute top-[22%] left-0 right-0 flex flex-col items-center text-center px-5 pointer-events-none z-50">
        <h1 className="text-white leading-[1.05]">
          <span
            className="block font-playfair italic font-normal text-6xl sm:text-7xl md:text-[88px] hero-anim hero-reveal"
            style={{ letterSpacing: "-0.02em", animationDelay: "0.2s" }}
          >
            Infrastructure
          </span>
          <span
            className="block font-bold text-5xl sm:text-7xl md:text-[84px] tracking-tight hero-anim hero-reveal"
            style={{ letterSpacing: "-0.04em", animationDelay: "0.35s" }}
          >
            provisioned instantly
          </span>
        </h1>
      </div>

      {/* Left Side 3 Floating Glassmorphic Feature Badges */}
      <div className="hidden lg:flex absolute top-[62%] -translate-y-1/2 left-10 md:left-[10%] flex-col gap-4 z-50 pointer-events-none">
        {/* Card 1: Automated WHM */}
        <div
          className="pointer-events-auto cursor-pointer group flex items-center gap-3 bg-[#111111]/90 backdrop-blur-xl border border-white/5 p-2.5 pr-6 rounded-2xl hero-anim hero-fade shadow-2xl w-max hover:bg-[#1a1a1a]/95 hover:border-white/15 hover:-translate-y-1 hover:shadow-black/50 transition-all duration-300"
          style={{ animationDelay: "0.5s" }}
        >
          <div className="w-10 h-10 bg-[#e8702a] rounded-full flex items-center justify-center text-white flex-shrink-0 group-hover:scale-110 group-hover:brightness-110 transition-all duration-300 shadow-lg shadow-[#e8702a]/30">
            <Zap size={18} className="fill-white/30" />
          </div>
          <div className="flex flex-col">
            <span className="text-white font-bold text-[13px] group-hover:text-[#e8702a] transition-colors duration-300">
              Automated WHM
            </span>
            <span className="text-white/50 text-[11px] font-medium mt-0.5 group-hover:text-white/70 transition-colors duration-300">
              Zero-touch cPanel creation
            </span>
          </div>
        </div>

        {/* Card 2: Smart Billing */}
        <div
          className="pointer-events-auto cursor-pointer group flex items-center gap-3 bg-[#111111]/90 backdrop-blur-xl border border-white/5 p-2.5 pr-6 rounded-2xl hero-anim hero-fade shadow-2xl w-max ml-10 hover:bg-[#1a1a1a]/95 hover:border-white/15 hover:-translate-y-1 hover:shadow-black/50 transition-all duration-300"
          style={{ animationDelay: "0.6s" }}
        >
          <div className="w-10 h-10 bg-[#e8702a] rounded-full flex items-center justify-center text-white flex-shrink-0 group-hover:scale-110 group-hover:brightness-110 transition-all duration-300 shadow-lg shadow-[#e8702a]/30">
            <CreditCard size={17} className="fill-white/30" />
          </div>
          <div className="flex flex-col">
            <span className="text-white font-bold text-[13px] group-hover:text-[#e8702a] transition-colors duration-300">
              Smart Billing
            </span>
            <span className="text-white/50 text-[11px] font-medium mt-0.5 group-hover:text-white/70 transition-colors duration-300">
              Invoices &amp; suspension auto-sync
            </span>
          </div>
        </div>

        {/* Card 3: Unified Support */}
        <div
          className="pointer-events-auto cursor-pointer group flex items-center gap-3 bg-[#111111]/90 backdrop-blur-xl border border-white/5 p-2.5 pr-6 rounded-2xl hero-anim hero-fade shadow-2xl w-max hover:bg-[#1a1a1a]/95 hover:border-white/15 hover:-translate-y-1 hover:shadow-black/50 transition-all duration-300"
          style={{ animationDelay: "0.7s" }}
        >
          <div className="w-10 h-10 bg-[#e8702a] rounded-full flex items-center justify-center text-white flex-shrink-0 group-hover:scale-110 group-hover:brightness-110 transition-all duration-300 shadow-lg shadow-[#e8702a]/30">
            <MessageCircle size={18} className="fill-white/30" />
          </div>
          <div className="flex flex-col">
            <span className="text-white font-bold text-[13px] group-hover:text-[#e8702a] transition-colors duration-300">
              Unified Support
            </span>
            <span className="text-white/50 text-[11px] font-medium mt-0.5 group-hover:text-white/70 transition-colors duration-300">
              Live chat &amp; ticketing system
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Left Narrative Text */}
      <div
        className="hidden sm:block absolute bottom-12 left-10 md:left-[10%] max-w-[320px] z-50 hero-anim hero-fade"
        style={{ animationDelay: "0.8s" }}
      >
        <p className="text-[13px] text-white/50 leading-[1.6]">
          Every layer of your cloud infrastructure is managed from one unified
          platform. From automated cPanel account creation to suspending
          inactive services, scale your hosting business without the manual
          overhead.
        </p>
      </div>

      {/* Bottom Right Conversion Box */}
      <div
        className="absolute bottom-8 sm:bottom-12 left-5 right-5 sm:left-auto sm:right-10 md:right-[10%] max-w-full sm:max-w-[340px] bg-[#111111]/90 backdrop-blur-xl border border-white/5 p-7 rounded-[20px] shadow-2xl z-50 hero-anim hero-fade flex flex-col gap-6"
        style={{ animationDelay: "0.9s" }}
      >
        <p className="text-[13px] text-white/60 leading-[1.6]">
          Our integrated systems let you peel back the complexity of hosting
          management. Automate invoices, track real-time payments, and resolve
          support tickets instantly from a single dashboard.
        </p>
        <button
          type="button"
          onClick={handleDeploy}
          className="bg-[#e8702a] hover:bg-[#d2611f] text-white text-[13px] font-semibold py-3 px-6 rounded-full transition-all hover:scale-[1.03] active:scale-95 w-fit pointer-events-auto cursor-pointer"
        >
          Deploy Now
        </button>
      </div>
    </section>
  );
}

/**
 * Features Section:
 * 6 infrastructure benefit cards with custom SVG badges.
 */
function FeaturesSection() {
  const { ref, isInView } = useInView();

  const features = [
    {
      title: "Free 24/7 Expert Support",
      desc: "Get free 24/7 technical support via ticket, email, phone, WhatsApp and live chat, included with every plan. Never pay extra for the guidance you need.",
      icon: (
        <svg
          viewBox="0 0 80 80"
          className="w-16 h-16 drop-shadow-sm"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle
            cx="40"
            cy="40"
            r="34"
            stroke="#dcfce7"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M40 6 A34 34 0 1 1 12 58"
            stroke="#65a30d"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path d="M40 0 L46 8 L34 8 Z" fill="#65a30d" />
          <text
            x="40"
            y="47"
            textAnchor="middle"
            fill="#334155"
            fontSize="22"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            24
          </text>
          <line
            x1="40"
            y1="53"
            x2="40"
            y2="58"
            stroke="#94a3b8"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      ),
    },
    {
      title: "Saturday Live Help Sessions",
      desc: "Book a spot in our weekly Saturday live sessions for interactive setup assistance and real-time troubleshooting with our support team.",
      icon: (
        <svg
          viewBox="0 0 80 80"
          className="w-16 h-16 drop-shadow-sm"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle
            cx="40"
            cy="40"
            r="34"
            stroke="#ffedd5"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M40 6 A34 34 0 1 1 14 56"
            stroke="#ea580c"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <rect
            x="25"
            y="27"
            width="30"
            height="26"
            rx="6"
            stroke="#334155"
            strokeWidth="3"
            fill="none"
          />
          <line
            x1="25"
            y1="36"
            x2="55"
            y2="36"
            stroke="#334155"
            strokeWidth="2.5"
          />
          <circle cx="34" cy="44" r="2.5" fill="#ea580c" />
          <circle cx="46" cy="44" r="2.5" fill="#ea580c" />
        </svg>
      ),
    },
    {
      title: "100% Licensed Software",
      desc: "Zero nulled or grey-market tools. Every control panel, security tool, and management utility runs on 100% genuine software licences.",
      icon: (
        <svg
          viewBox="0 0 80 80"
          className="w-16 h-16 drop-shadow-sm"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle
            cx="40"
            cy="40"
            r="34"
            stroke="#e0f2fe"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M40 6 A34 34 0 1 1 14 56"
            stroke="#0284c7"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M40 24 L52 28 V38 C52 46 47 52 40 55 C33 52 28 46 28 38 V28 Z"
            fill="#e0f2fe"
            stroke="#0284c7"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M35 39 L39 43 L46 34"
            stroke="#0284c7"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
    },
    {
      title: "Creator & Community Perks",
      desc: "Unlock exclusive hosting discounts for Sri Lankan students and academic clubs, new startups, and web agencies and freelancers.",
      icon: (
        <svg
          viewBox="0 0 80 80"
          className="w-16 h-16 drop-shadow-sm"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle
            cx="40"
            cy="40"
            r="34"
            stroke="#fef3c7"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M40 6 A34 34 0 1 1 14 56"
            stroke="#d97706"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M40 25 L44 34 L54 35 L46 42 L49 52 L40 46 L31 52 L34 42 L26 35 L36 34 Z"
            fill="#fde68a"
            stroke="#d97706"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
      ),
    },
    {
      title: "Advanced cPGuard Security",
      desc: "Keep your site safe with automated malware scanning, real-time threat isolation, and automated malware removal at no additional cost.",
      icon: (
        <svg
          viewBox="0 0 80 80"
          className="w-16 h-16 drop-shadow-sm"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle
            cx="40"
            cy="40"
            r="34"
            stroke="#dcfce7"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M40 6 A34 34 0 1 1 14 56"
            stroke="#16a34a"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M40 23 L54 28 V38 C54 48 48 53 40 57 C32 53 26 48 26 38 V28 Z"
            fill="#dcfce7"
            stroke="#16a34a"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M36 39 L40 43 L46 35"
            stroke="#16a34a"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
    },
    {
      title: "Local Care, European Power",
      desc: "Experience dedicated 24/7 local support backed by high-speed enterprise data centres in London for reliable uptime and fast performance.",
      icon: (
        <svg
          viewBox="0 0 80 80"
          className="w-16 h-16 drop-shadow-sm"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle
            cx="40"
            cy="40"
            r="34"
            stroke="#ede9fe"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M40 6 A34 34 0 1 1 14 56"
            stroke="#7c3aed"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <circle cx="40" cy="40" r="14" stroke="#7c3aed" strokeWidth="3" />
          <ellipse
            cx="40"
            cy="40"
            rx="7"
            ry="14"
            stroke="#7c3aed"
            strokeWidth="2.5"
          />
          <line
            x1="26"
            y1="40"
            x2="54"
            y2="40"
            stroke="#7c3aed"
            strokeWidth="2.5"
          />
        </svg>
      ),
    },
  ];

  return (
    <section
      ref={ref}
      className="bg-[#fafafa] py-28 sm:py-36 relative overflow-hidden border-t border-gray-200/80 text-gray-900"
    >
      <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:24px_24px] opacity-60 pointer-events-none" />
      <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-[#e8702a]/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 left-10 w-[400px] h-[400px] bg-blue-500/5 rounded-full blur-[100px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
        <div
          className={`max-w-3xl mb-20 scroll-hidden ${
            isInView ? "scroll-visible" : ""
          }`}
        >
          <div className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#e8702a] text-white shadow-sm mb-5">
            <span className="font-bold tracking-wider uppercase text-[11px]">
              FEATURES &amp; INFRASTRUCTURE
            </span>
          </div>
          <h3 className="text-4xl sm:text-5xl font-bold text-gray-900 tracking-tight leading-tight">
            Why Choose{" "}
            <span className="font-playfair italic text-[#e8702a]">
              Server Salad
            </span>{" "}
            for High-Performance Hosting?
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((f, i) => (
            <div
              key={i}
              className={`relative bg-white rounded-[32px] p-9 min-h-[320px] shadow-[0_10px_35px_-5px_rgba(0,0,0,0.06),0_2px_10px_rgba(0,0,0,0.02)] hover:shadow-[0_20px_45px_-8px_rgba(0,0,0,0.1)] hover:-translate-y-1.5 transition-all duration-300 scroll-hidden flex flex-col justify-start text-left border border-gray-100 ${
                isInView ? "scroll-visible" : ""
              }`}
              style={{ transitionDelay: `${i * 90}ms` }}
            >
              <div className="mb-8">{f.icon}</div>
              <h4 className="text-[22px] font-extrabold text-[#111827] mb-4 tracking-tight leading-snug">
                {f.title}
              </h4>
              <p className="text-[#374151] leading-relaxed text-[15px] font-normal">
                {f.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Pricing Section:
 * Connects to GET /catalog/products (API_CONTRACT.md Section 3.1) with robust fallback.
 */
function PricingSection() {
  const router = useRouter();
  const { ref, isInView } = useInView();
  const [products, setProducts] = useState<HostingProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      setIsLoading(true);
      setCatalogError(null);
      try {
        const result = await apiFetch<
          HostingProduct[] | { success?: boolean; data?: HostingProduct[] }
        >("/catalog/products");

        const list = Array.isArray(result) ? result : result?.data;
        if (!Array.isArray(list) || list.length === 0) {
          throw new Error(
            "No published hosting plans were returned by the catalog API.",
          );
        }
        if (active) setProducts(list);
      } catch (err: unknown) {
        if (active) {
          setProducts([]);
          setCatalogError(
            err instanceof Error
              ? err.message
              : "Failed to load hosting plans from the server.",
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  const webPlans = products.filter((p) => p.type === "SHARED");
  const vpsPlans = products.filter((p) => p.type === "VPS");

  const getMinMonthlyPrice = (list: HostingProduct[]): number | null => {
    if (list.length === 0) return null;
    return Math.min(...list.map((p) => Number(p.priceMonthlyLkr)));
  };

  const categories = [
    {
      key: "web" as const,
      name: "Web Hosting",
      tagline: "Fast, reliable hosting for websites, blogs, and businesses.",
      startingPrice: getMinMonthlyPrice(webPlans),
      planCount: webPlans.length,
      isPopular: false,
      features: [
        "100% genuine licensed control panel",
        "Pure NVMe cloud storage",
        "Auto-renewing Free SSL",
        "Advanced cPGuard Security & WAF",
        "Automated cloud backups",
        "Free 24/7 expert support",
      ],
      buttonLabel: "Get Started",
    },
    {
      key: "vps" as const,
      name: "VPS Hosting",
      tagline:
        "Dedicated vCPU, NVMe storage, and root access for growing apps.",
      startingPrice: getMinMonthlyPrice(vpsPlans),
      planCount: vpsPlans.length,
      isPopular: true,
      features: [
        "Dedicated IP address",
        "Dedicated vCPU & NVMe storage",
        "Full root access included",
        "Unlimited high-speed bandwidth",
        "Advanced cPGuard Security",
        "Automated backups & snapshots",
      ],
      buttonLabel: "Get Started",
    },
  ];

  const handleChooseCategory = (category: "web" | "vps") => {
    router.push(`/pricing?type=${category}`);
  };

  return (
    <section
      id="pricing"
      ref={ref}
      className="bg-[#0a0a0a] py-24 sm:py-32 relative overflow-hidden border-t border-white/5"
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
        <div
          className={`text-center max-w-3xl mx-auto mb-20 scroll-hidden ${
            isInView ? "scroll-visible" : ""
          }`}
        >
          <h2 className="text-[#e8702a] font-semibold tracking-wide uppercase text-sm mb-4">
            Pricing
          </h2>
          <h3 className="text-4xl sm:text-5xl font-bold text-white tracking-tight leading-tight">
            Simple, Transparent Pricing
          </h3>
        </div>

        {isLoading && (
          <div className="py-16 text-center text-sm text-white/60">
            Loading live hosting plans...
          </div>
        )}

        {!isLoading && catalogError && (
          <div
            role="alert"
            className="max-w-xl mx-auto p-6 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-center"
          >
            <p className="text-sm font-semibold text-rose-200">
              {catalogError}
            </p>
          </div>
        )}

        {!isLoading && !catalogError && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
            {categories.map((cat, idx) => (
              <div
                key={cat.key}
                className={`relative rounded-[32px] p-10 transition-colors duration-300 scroll-hidden ${
                  cat.isPopular
                    ? "bg-gradient-to-b from-[#1a1310] to-[#111111] border border-[#e8702a]/30"
                    : "bg-[#111111] border border-white/10 hover:border-white/20"
                } ${isInView ? "scroll-visible" : ""}`}
                style={{ transitionDelay: `${idx * 150}ms` }}
              >
                {cat.isPopular && (
                  <div className="absolute top-0 right-10 -translate-y-1/2 bg-[#e8702a] text-white text-xs font-bold px-4 py-1.5 rounded-full uppercase tracking-wide">
                    Most Popular
                  </div>
                )}

                <h4 className="text-2xl font-bold text-white mb-2">
                  {cat.name}
                </h4>
                <p className="text-white/50 text-sm mb-8">{cat.tagline}</p>

                <div className="flex items-baseline gap-2 mb-8 pb-8 border-b border-white/10">
                  {cat.startingPrice !== null ? (
                    <>
                      <span className="text-xs uppercase tracking-wider text-white/50 mr-1">
                        Starting at
                      </span>
                      <span className="text-5xl font-bold text-white">
                        LKR {cat.startingPrice.toLocaleString()}
                      </span>
                      <span className="text-white/50">/month</span>
                    </>
                  ) : (
                    <span className="text-lg font-semibold text-rose-300">
                      No published plans available
                    </span>
                  )}
                </div>

                <ul className="space-y-4 mb-10">
                  {cat.features.map((feat, i) => (
                    <li
                      key={i}
                      className="flex items-center gap-3 text-white/80 text-sm"
                    >
                      <CheckCircle2
                        size={18}
                        className="text-[#e8702a] flex-shrink-0"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  disabled={cat.planCount === 0}
                  onClick={() => handleChooseCategory(cat.key)}
                  className={`w-full py-4 rounded-full font-semibold transition-all hover:scale-[1.01] active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    cat.isPopular
                      ? "bg-[#e8702a] hover:bg-[#d2611f] text-white hover:-translate-y-0.5"
                      : "bg-white/5 hover:bg-white/10 border border-white/10 text-white"
                  }`}
                >
                  {cat.planCount === 0 ? "Unavailable" : cat.buttonLabel}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * Global Network Map Section:
 * Datacenter world map with pulsing radar indicators for London and Colombo.
 */
function MapSection() {
  const { ref, isInView } = useInView();

  return (
    <section
      id="network"
      ref={ref}
      className="bg-[#f8f9fa] py-24 sm:py-32 relative overflow-hidden border-t border-gray-200 text-gray-900"
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
        <div
          className={`text-center max-w-3xl mx-auto mb-16 scroll-hidden ${
            isInView ? "scroll-visible" : ""
          }`}
        >
          <h2 className="text-[#e8702a] font-semibold tracking-wide uppercase text-sm mb-4">
            Global Network
          </h2>
          <h3 className="text-4xl sm:text-5xl font-bold text-gray-900 tracking-tight leading-tight">
            Always close to your users
          </h3>
        </div>

        <div
          className={`relative w-full mx-auto aspect-[2/1] bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden scroll-hidden ${
            isInView ? "scroll-visible" : ""
          }`}
          style={{ transitionDelay: "150ms" }}
        >
          {/* Vector World Map Background */}
          <div
            className="absolute inset-0 opacity-20 pointer-events-none"
            style={{
              backgroundImage: `url(${WORLD_MAP_SVG})`,
              backgroundSize: "contain",
              backgroundPosition: "center",
              backgroundRepeat: "no-repeat",
            }}
          />

          {/* UK Marker */}
          <div
            className="absolute group cursor-pointer"
            style={{ top: "18%", left: "47%" }}
          >
            <div className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#e8702a] opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#e8702a] border-[1.5px] border-white" />
            </div>

            {/* Hover Tooltip */}
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 w-max bg-white rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.1)] border border-gray-100 p-3 opacity-0 group-hover:opacity-100 group-hover:-translate-y-2 transition-all duration-300 pointer-events-none z-20">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-base">🇬🇧</span>
                <span className="font-bold text-gray-900 text-sm">
                  London, UK
                </span>
              </div>
              <span className="text-gray-500 text-xs block">
                Enterprise Data Centre
              </span>
              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-[6px] border-transparent border-t-white" />
            </div>
          </div>

          {/* Sri Lanka Marker */}
          <div
            className="absolute group cursor-pointer"
            style={{ top: "44%", left: "67%" }}
          >
            <div className="relative flex h-2.5 w-2.5">
              <span
                className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#e8702a] opacity-75"
                style={{ animationDelay: "0.5s" }}
              />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#e8702a] border-[1.5px] border-white" />
            </div>

            {/* Hover Tooltip */}
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 w-max bg-white rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.1)] border border-gray-100 p-3 opacity-0 group-hover:opacity-100 group-hover:-translate-y-2 transition-all duration-300 pointer-events-none z-20">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-base">🇱🇰</span>
                <span className="font-bold text-gray-900 text-sm">
                  Colombo, LK
                </span>
              </div>
              <span className="text-gray-500 text-xs block">
                Local Support Hub
              </span>
              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-[6px] border-transparent border-t-white" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * FAQ Accordion Section:
 * Pre-sales customer knowledgebase with smooth expand/collapse toggles.
 */
function FaqSection() {
  const { ref, isInView } = useInView();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: "What makes Server Salad different from other hosts?",
      a: "We prioritize performance and reliability above all else. Every server runs on 100% genuine licensed software, high-speed NVMe storage, and is backed by our free 24/7 technical expert team.",
    },
    {
      q: "Do you offer free website migrations?",
      a: "Yes! Our migration experts will seamlessly transfer your cPanel accounts, databases, and emails from your old host to Server Salad with zero downtime and completely free of charge.",
    },
    {
      q: "Can I upgrade my hosting plan later?",
      a: "Absolutely. As your traffic grows, you can easily scale up your CPU, RAM, and storage with a single click from your dashboard—no hidden fees or complex migrations required.",
    },
    {
      q: "What is included in the Advanced cPGuard Security?",
      a: "cPGuard offers real-time malware scanning, a powerful Web Application Firewall (WAF), brute-force login protection, and automatic threat isolation to ensure your site remains secure 24/7.",
    },
    {
      q: "Where are your data centres located?",
      a: "Our primary enterprise data centres are located in London, UK, ensuring rapid delivery to European audiences. We also maintain local support hubs in Colombo, Sri Lanka.",
    },
  ];

  return (
    <section
      id="faq"
      ref={ref}
      className="bg-white py-24 sm:py-32 relative overflow-hidden border-t border-gray-100 text-gray-900"
    >
      <div className="max-w-4xl mx-auto px-6 lg:px-8 relative z-10">
        <div
          className={`text-center mb-16 scroll-hidden ${
            isInView ? "scroll-visible" : ""
          }`}
        >
          <h2 className="text-[#e8702a] font-semibold tracking-wide uppercase text-sm mb-4">
            FAQ
          </h2>
          <h3 className="text-4xl sm:text-5xl font-bold text-gray-900 tracking-tight leading-tight">
            Frequently Asked Questions
          </h3>
        </div>

        <div
          className={`space-y-4 scroll-hidden ${
            isInView ? "scroll-visible" : ""
          }`}
          style={{ transitionDelay: "150ms" }}
        >
          {faqs.map((faq, i) => {
            const isOpen = openIndex === i;
            return (
              <div
                key={i}
                className={`border rounded-2xl transition-all duration-300 overflow-hidden ${
                  isOpen
                    ? "border-[#e8702a]/30 bg-[#fcf5f1]"
                    : "border-gray-200 bg-white hover:border-gray-300"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : i)}
                  className="w-full flex items-center justify-between p-6 text-left cursor-pointer"
                >
                  <span
                    className={`font-semibold text-lg transition-colors pr-8 ${
                      isOpen ? "text-[#e8702a]" : "text-gray-900"
                    }`}
                  >
                    {faq.q}
                  </span>
                  <div
                    className={`flex-shrink-0 ml-4 transition-transform duration-300 ${
                      isOpen ? "rotate-180 text-[#e8702a]" : "text-gray-400"
                    }`}
                  >
                    {isOpen ? <Minus size={20} /> : <Plus size={20} />}
                  </div>
                </button>
                <div
                  className={`px-6 overflow-hidden transition-all duration-300 ease-in-out ${
                    isOpen ? "max-h-40 pb-6 opacity-100" : "max-h-0 opacity-0"
                  }`}
                >
                  <p className="text-gray-600 leading-relaxed text-sm">
                    {faq.a}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/**
 * Main Storefront Homepage View
 */
export default function HomePage() {
  return (
    <>
      {/* Visual Animation & Typography Styles */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,400;1,500;1,600&display=swap');

        .font-playfair {
          font-family: 'Playfair Display', serif;
        }

        @keyframes heroReveal {
          0% { opacity: 0; transform: translateY(28px); filter: blur(12px); }
          100% { opacity: 1; transform: translateY(0); filter: blur(0); }
        }

        @keyframes heroFadeUp {
          0% { opacity: 0; transform: translateY(20px); }
          100% { opacity: 1; transform: translateY(0); }
        }

        @keyframes heroZoom {
          0% { transform: scale(1.12); }
          100% { transform: scale(1); }
        }

        .hero-anim {
          opacity: 0;
          animation-fill-mode: forwards;
          animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
        }
        .hero-reveal {
          animation-name: heroReveal;
          animation-duration: 1.1s;
        }
        .hero-fade {
          animation-name: heroFadeUp;
          animation-duration: 1s;
        }
        .hero-zoom {
          animation: heroZoom 1.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .scroll-hidden {
          opacity: 0;
          transform: translateY(30px);
          transition: all 0.8s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .scroll-visible {
          opacity: 1;
          transform: translateY(0);
        }

        @media (prefers-reduced-motion: reduce) {
          .hero-anim, .hero-zoom {
            animation: none;
            opacity: 1;
          }
        }
      `}</style>

      <HeroSection />
      <FeaturesSection />
      <PricingSection />
      <MapSection />
      <FaqSection />
    </>
  );
}
