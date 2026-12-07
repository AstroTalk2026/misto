/** Misto · 奇点俱乐部根布局：挂载 Jotai 与长生命周期 @astro/sdk 会话。 */
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Provider } from "jotai";
import { MistoSdkProvider } from "@/adapters/sdk/MistoSdkProvider";
import { PwaBootstrap } from "@/features/pwa/PwaBootstrap";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f9fc" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0f17" },
  ],
};

export const metadata: Metadata = {
  title: "Misto · 奇点俱乐部",
  description: "少爬楼，多同频 — 简单、有灵性的轻兴趣社群",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "奇点俱乐部",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/icons/icon-192.png",
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" data-theme="light">
      <body className="h-dvh w-full overflow-hidden">
        <Provider>
          <PwaBootstrap />
          <MistoSdkProvider>{children}</MistoSdkProvider>
        </Provider>
      </body>
    </html>
  );
}
