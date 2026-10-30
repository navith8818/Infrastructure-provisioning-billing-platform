
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { OrderProvider } from "@/context/OrderContext";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Server Salad Cloud Services",
  description:
    "Cloud Infrastructure Provisioning, Web Hosting & Cloud Solutions.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full scroll-smooth`}
    >
      <body className="min-h-full flex flex-col font-sans antialiased text-[#111827] bg-white">
        <OrderProvider>{children}</OrderProvider>
      </body>
    </html>
  );
}
