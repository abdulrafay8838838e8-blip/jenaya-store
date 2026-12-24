/** Plain-language versions of the codes raised by the database functions. */
const messages: Record<string, string> = {
  EMPTY_CART: "Your cart is empty.",
  CART_TOO_LARGE: "That is a lot of pieces for one order. Please split it, or message us.",
  BAD_QUANTITY: "One of the quantities is not valid. Please check your cart.",
  BAD_NAME: "Enter your full name.",
  BAD_PHONE: "Enter a valid phone number, for example 0300 1234567.",
  BAD_EMAIL: "Enter a valid email address.",
  BAD_ADDRESS: "Enter your complete delivery address.",
  BAD_CITY: "Enter your city.",
  BAD_POSTAL: "That postal code is too long.",
  BAD_PAYMENT_METHOD: "That payment method is not available any more. Choose another one.",
  TOO_MANY_ORDERS: "Several orders were just placed with this phone number. Please wait an hour or message us.",
  CART_CHANGED: "Something in your cart changed since you opened it. Check the updated total, then order again.",
  DISCOUNT_INVALID: "That discount code can no longer be used. Remove it to continue.",
  ORDER_NOT_FOUND: "We could not find that order.",
  PROOF_NOT_NEEDED: "This order does not need a payment proof.",
  ALREADY_VERIFIED: "This payment has already been checked.",
  PROOF_MISSING: "The receipt did not finish uploading. Please try again.",
  BAD_MESSAGE: "Write a little more so we can help.",
  TOO_MANY_MESSAGES: "You have sent several messages already. We will reply soon.",
  INVITE_INVALID: "That setup code is wrong, already used or expired.",
  LOGIN_INVALID: "An account with this email already exists with a different password. Use that password here.",
  NOT_ALLOWED: "Your account is not allowed to do that.",
  NOT_ENOUGH_STOCK: "There is not enough stock left to reopen this order.",
};

type DbError = { message?: string; code?: string; details?: string | null };

export const errorCode = (e: DbError | null | undefined) => (e?.message && e.message in messages ? e.message : null);

export function explain(e: DbError | null | undefined, fallback = "Something went wrong on our side. Please try again in a moment.") {
  const code = errorCode(e);
  if (code) return messages[code];
  console.error("Database error:", e?.code, e?.message);
  return fallback;
}

/** For the dashboard, where the reason behind a rejected save is useful. */
export function explainAdmin(e: DbError | null | undefined) {
  const text = `${e?.message ?? ""} ${e?.details ?? ""}`;
  if (e?.code === "23505") {
    if (text.includes("slug")) return "Another item already uses this web address. Change it slightly.";
    if (text.includes("sku")) return "Another product already uses this SKU.";
    if (text.includes("variant_unique_option")) return "Two options have the same colour and size.";
    if (text.includes("code")) return "That code already exists.";
    return "That already exists.";
  }
  if (e?.code === "STALE") return "Stock changed while you were looking. The page now shows the latest number.";
  if (text.includes("sale_below_price")) return "The sale price must be lower than the regular price.";
  if (text.includes("manual_needs_account")) return "Add an account number before switching this payment method on.";
  if (e?.code === "42501") return "Your session has ended or you do not have access. Sign in again.";
  return explain(e, "That could not be saved. Please try again.");
}
