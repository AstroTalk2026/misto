/** 私聊图片下载源选择单测：原图优先，原图加密元数据缺失时退回缩略图。 */
import { describe, expect, it } from "vitest";
import type { MediaEncryptionPayload } from "@/features/cosmos/model/mistoStore";
import { resolveDmImageAttachment } from "./dmImage";

const originalEncryption: MediaEncryptionPayload = {
  algorithm: "AES-256-GCM",
  key: new Uint8Array(32).fill(1),
  iv: new Uint8Array(12).fill(2),
  mimeType: "image/jpeg",
};

const thumbnailEncryption: MediaEncryptionPayload = {
  algorithm: "AES-256-GCM",
  key: new Uint8Array(32).fill(3),
  iv: new Uint8Array(12).fill(4),
  mimeType: "image/jpeg",
};

describe("resolveDmImageAttachment", () => {
  it("prefers the original image when its encryption metadata is present", () => {
    expect(
      resolveDmImageAttachment({
        imageUrl: "https://cdn/original.jpg",
        thumbnailUrl: "https://cdn/thumb.jpg",
        originalEncryption,
        thumbnailEncryption,
      }),
    ).toEqual({
      url: "https://cdn/original.jpg",
      role: "originalUrl",
      encryption: originalEncryption,
    });
  });

  it("falls back to the thumbnail when only the thumbnail is encrypted", () => {
    expect(
      resolveDmImageAttachment({
        imageUrl: "https://cdn/original.jpg",
        thumbnailUrl: "https://cdn/thumb.jpg",
        thumbnailEncryption,
      }),
    ).toEqual({
      url: "https://cdn/thumb.jpg",
      role: "thumbnailUrl",
      encryption: thumbnailEncryption,
    });
  });

  it("uses the thumbnail when no original url exists", () => {
    expect(
      resolveDmImageAttachment({
        thumbnailUrl: "https://cdn/thumb.jpg",
        thumbnailEncryption,
      }),
    ).toEqual({
      url: "https://cdn/thumb.jpg",
      role: "thumbnailUrl",
      encryption: thumbnailEncryption,
    });
  });

  it("keeps plain originals unencrypted", () => {
    expect(
      resolveDmImageAttachment({
        imageUrl: "https://cdn/original.jpg",
        thumbnailUrl: "https://cdn/thumb.jpg",
      }),
    ).toEqual({
      url: "https://cdn/original.jpg",
      role: "originalUrl",
      encryption: undefined,
    });
  });

  it("returns null when there is no image url", () => {
    expect(resolveDmImageAttachment({})).toBeNull();
  });
});
