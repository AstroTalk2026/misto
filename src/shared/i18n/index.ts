"use client";
/** Misto 结构化国际化运行时：以根目录 messages/*.json 为单一数据源，提供强类型 t(key, params) 翻译。 */
import { useCallback } from "react";
import { useAtomValue } from "jotai";
import { localeAtom, type LocaleCode } from "@/shared/state/appAtoms";
import zhCN from "../../../messages/zh-CN.json";
import en from "../../../messages/en.json";
import ja from "../../../messages/ja.json";

export type MessageKey = keyof typeof zhCN;

const CATALOGS: Record<LocaleCode, Record<MessageKey, string>> = {
  zh: zhCN,
  en,
  ja,
};

export function formatMessage(
  locale: LocaleCode,
  key: MessageKey,
  params?: Record<string, string | number>,
): string {
  const dict = CATALOGS[locale] ?? CATALOGS.zh;
  let text = dict[key] ?? CATALOGS.zh[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
  }
  return text;
}

export function useI18n() {
  const locale = useAtomValue(localeAtom);
  const t = useCallback(
    (key: MessageKey, params?: Record<string, string | number>) =>
      formatMessage(locale, key, params),
    [locale],
  );
  return { locale, t };
}
