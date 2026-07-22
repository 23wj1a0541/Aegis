import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AEGIS — Energy Supply Chain Resilience Command Center",
  description: "Energy Supply Chain Resilience Command Center",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans bg-bg-primary text-slate-200 antialiased h-screen overflow-hidden">
        <Navbar />
        <main className="relative" style={{ height: "calc(100vh - 48px)" }}>{children}</main>
      </body>
    </html>
  );
}
