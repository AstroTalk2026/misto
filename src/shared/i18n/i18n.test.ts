import { describe, expect, it } from "vitest";
import zhCN from "../../../messages/zh-CN.json";
import en from "../../../messages/en.json";
import ja from "../../../messages/ja.json";
import { formatMessage } from "./index";

describe("misto i18n catalogs", () => {
  it("keeps identical keys across zh-CN, en, and ja", () => {
    const zhKeys = Object.keys(zhCN).sort();
    expect(Object.keys(en).sort()).toEqual(zhKeys);
    expect(Object.keys(ja).sort()).toEqual(zhKeys);
  });

  it("contains no untranslated Chinese characters in en.json", () => {
    for (const [key, value] of Object.entries(en)) {
      expect(/[\u3400-\u9fff]/.test(value), `Untranslated CJK in en.${key}`).toBe(false);
    }
  });

  it("interpolates named parameters correctly", () => {
    expect(formatMessage("en", "manage_title", { name: "Misto" })).toBe("Manage · Misto");
    expect(formatMessage("zh", "brief_posts_count", { count: 5 })).toBe("5 篇帖子");
    expect(formatMessage("ja", "voice_in_room_count", { count: 3 })).toBe("3 人参加中");
  });
});
