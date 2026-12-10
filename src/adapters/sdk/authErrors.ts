/** 认证错误归一化：识别服务端“账号已存在”业务错误码，供登录页做“提示并转登录”的引导。 */
export type DuplicateAccountField = "account" | "phone" | "email";

export interface AuthFailureInit {
  code?: number | null;
  duplicateField?: DuplicateAccountField | null;
}

/** 保留服务端业务错误码的认证失败，避免页面只能拿到被改写过的文案。 */
export class AuthFailure extends Error {
  readonly code: number | null;
  readonly duplicateField: DuplicateAccountField | null;

  constructor(message: string, init: AuthFailureInit = {}) {
    super(message);
    this.name = "AuthFailure";
    this.code = init.code ?? null;
    this.duplicateField = init.duplicateField ?? null;
  }
}

/**
 * 后端 UserCodeDetailEnum 的 DUPLICATE_* 错误码。
 * 完整码 = 业务模型(USER=5) * 1_000_000 + 模块(USER_OPERATION=3) * 10_000 + 详细码 * 10。
 */
const DUPLICATE_ACCOUNT_FIELD_BY_CODE: Record<number, DuplicateAccountField> = {
  5033020: "account",
  5033030: "phone",
  5033040: "email",
};

/** 错误码缺失时（如网关改写错误）按服务端中英文文案兜底识别。 */
const DUPLICATE_ACCOUNT_MESSAGE_PATTERNS: Array<[DuplicateAccountField, RegExp]> = [
  ["account", /用户名已存在|username already exists/i],
  ["phone", /手机号已存在|phone number already exists/i],
  ["email", /邮箱已存在|email already exists/i],
];

function numericCodeOf(error: unknown): number | null {
  if (!error || typeof error !== "object") return null;
  const code = (error as { code?: unknown }).code;
  return typeof code === "number" && Number.isFinite(code) ? code : null;
}

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "";
}

/** 返回注册冲突的具体字段；非“已存在”错误返回 null。 */
export function findDuplicateAccountField(error: unknown): DuplicateAccountField | null {
  if (error instanceof AuthFailure && error.duplicateField) {
    return error.duplicateField;
  }
  const code = numericCodeOf(error);
  if (code !== null) {
    const field = DUPLICATE_ACCOUNT_FIELD_BY_CODE[code];
    if (field) return field;
  }
  const message = messageOf(error);
  if (message) {
    for (const [field, pattern] of DUPLICATE_ACCOUNT_MESSAGE_PATTERNS) {
      if (pattern.test(message)) return field;
    }
  }
  return null;
}

/** 把任意异常收敛为带错误码的 AuthFailure，并保留原始文案。 */
export function toAuthFailure(error: unknown, fallback: string): AuthFailure {
  if (error instanceof AuthFailure) return error;
  const message = messageOf(error).trim() || fallback;
  return new AuthFailure(message, {
    code: numericCodeOf(error),
    duplicateField: findDuplicateAccountField(error),
  });
}
