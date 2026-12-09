/** 消息预览文本格式化：将图片 Markdown（![filename](url)）或裸图片链接统一折叠为国际化的 [图片]/[Image]/[画像]，不暴露文件名。 */
import { formatMessage } from "@/shared/i18n";
import type { LocaleCode } from "@/shared/state/appAtoms";

const PURE_IMAGE_MD_RE =
  /^!\[[^\]]*\]\((blob:[^)\s]+|https?:\/\/[^)\s]+|\/[^)\s]+)\)$/;
const INLINE_IMAGE_MD_RE =
  /!\[[^\]]*\]\((blob:[^)\s]+|https?:\/\/[^)\s]+|\/[^)\s]+)\)/g;

export function isImageMarkdownMessage(raw: string): boolean {
  return PURE_IMAGE_MD_RE.test(raw.trim());
}

export function formatMessagePreview(raw: string, locale: LocaleCode): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const imageLabel = formatMessage(locale, "msg_image_placeholder");
  if (trimmed === "[图片]" || trimmed === "[Image]" || trimmed === "[画像]") {
    return imageLabel;
  }
  if (PURE_IMAGE_MD_RE.test(trimmed)) {
    return imageLabel;
  }
  if (INLINE_IMAGE_MD_RE.test(trimmed)) {
    return trimmed.replace(INLINE_IMAGE_MD_RE, imageLabel);
  }
  return trimmed;
}
