/** Misto · 雾语社（晨雾语社）根布局：挂载 Jotai 与长生命周期 @astro/sdk 会话。 */
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Provider } from "jotai";
import { MistoSdkProvider } from "@/adapters/sdk/MistoSdkProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Misto · 雾语社（晨雾语社）",
  description: "少爬楼，多同频 — 简单、有灵性的 AI 轻兴趣社群",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" data-theme="light">
      <body className="min-h-screen overflow-hidden">
        <Provider>
          <MistoSdkProvider>{children}</MistoSdkProvider>
        </Provider>
      </body>
    </html>
  );
}
