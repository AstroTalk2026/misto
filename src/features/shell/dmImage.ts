/** 私聊图片消息的下载源选择：优先原图，原图元数据不完整时退回单独加密的缩略图。 */
import type { DmMessage, MediaEncryptionPayload } from "@/features/cosmos/model/mistoStore";

export interface DmImageAttachment {
  url: string;
  role: "originalUrl" | "thumbnailUrl";
  encryption?: MediaEncryptionPayload;
}

export function resolveDmImageAttachment(
  message: Pick<
    DmMessage,
    "imageUrl" | "thumbnailUrl" | "originalEncryption" | "thumbnailEncryption"
  >,
): DmImageAttachment | null {
  const original = message.imageUrl?.trim() || "";
  const thumbnail = message.thumbnailUrl?.trim() || "";
  if (!original && !thumbnail) return null;

  const useThumbnail =
    Boolean(thumbnail) &&
    (!original || (!message.originalEncryption && Boolean(message.thumbnailEncryption)));

  if (useThumbnail) {
    return {
      url: thumbnail,
      role: "thumbnailUrl",
      encryption: message.thumbnailEncryption ?? message.originalEncryption,
    };
  }

  return {
    url: original,
    role: "originalUrl",
    encryption: message.originalEncryption ?? message.thumbnailEncryption,
  };
}
