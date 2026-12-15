import {
  formatPhoneNumberIntl,
  isPossiblePhoneNumber,
  parsePhoneNumber,
} from "react-phone-number-input"

export function parseInternationalPhone(value: string | null | undefined): string | undefined {
  const text = value?.trim()
  if (!text?.startsWith("+")) return undefined
  return parsePhoneNumber(text)?.number
}

export function formatPhoneForDocument(value: string): string {
  const number = parseInternationalPhone(value)
  return number ? formatPhoneNumberIntl(number) : value
}

export function isAcceptablePhoneNumber(value: string): boolean {
  const text = value.trim()
  // The new input emits digits with a leading +. Keep older local strings usable.
  return !/^\+\d+$/.test(text) || isPossiblePhoneNumber(text)
}
