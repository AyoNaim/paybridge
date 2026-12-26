
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";

import { NavShell } from "@/components/NavShell";
import { ProjectProvider } from "@/lib/project-context";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  applicationName: "PayBridge",

  title: {
    default: "PayBridge | Developer Console",
    template: "%s | PayBridge",
  },

  description:
    "Your payment infrastructure, in one place. Inspect transactions, monitor webhooks, and manage Paystack and Flutterwave integrations.",

  keywords: [
    "PayBridge",
    "payment infrastructure",
    "Paystack",
    "Flutterwave",
    "payment API",
    "developer console",
    "transaction monitoring",
    "webhook debugging",
  ],

  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },

  referrer: "strict-origin-when-cross-origin",

  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light",
};

export interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html
      lang="en"
      className={`${geist.variable} ${geistMono.variable}`}
    >
      <body>
        <ProjectProvider>
          <NavShell>{children}</NavShell>
        </ProjectProvider>
        <Toaster />
      </body>
    </html>
  );
}
