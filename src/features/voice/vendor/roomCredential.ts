import type { IMClient } from "@astro/sdk/browser";
import type { VoiceCredential } from "./createVendorRoom";

/** TRTC authenticates the account with UserSig and the individual room with PrivateMapKey. */
export async function getRoomCredential(rtc: Pick<IMClient["rtc"], "rtcSig">,
  roomId: string, video: boolean, signal: AbortSignal, expectedChannel?: string): Promise<VoiceCredential> {
  signal.throwIfAborted();
  if (!roomId.trim() || roomId.includes("/")) throw new Error("Invalid RTC room");
  const credential = await rtc.rtcSig({ roomId, privilegeMap: 0 });
  signal.throwIfAborted();
  const channel = credential.channelType.trim().toUpperCase();
  if (!credential.userSig || !credential.sdkAppId || !channel ||
      (credential.roomId && credential.roomId !== roomId) ||
      (expectedChannel && expectedChannel.trim().toUpperCase() !== channel)) throw new Error("Invalid room credential");
  const base = { ...credential, roomId };
  if (channel !== "TRTC") return base;
  const permission = await rtc.rtcSig({ roomId, privilegeMap: video ? 63 : 15 });
  signal.throwIfAborted();
  if (!permission.userSig || permission.roomId !== roomId || permission.sdkAppId !== credential.sdkAppId ||
      permission.channelType.trim().toUpperCase() !== channel) throw new Error("Invalid room permission");
  return { ...base, privateMapKey: permission.userSig };
}
