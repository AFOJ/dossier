import { formatPhoneNumberIntl, parsePhoneNumber } from "react-phone-number-input"
import { validatePhoneNumberLength } from "libphonenumber-js"

export function parseInternationalPhone(value: string | null | undefined): string | undefined {
  const text = value?.trim()
  if (!text?.startsWith("+")) return undefined
  return parsePhoneNumber(text)?.number
}

export function formatPhoneForDocument(value: string): string {
  const number = parseInternationalPhone(value)
  return number ? formatPhoneNumberIntl(number) : value
}

export function phoneNumberError(value: string): string | undefined {
  const text = value.trim()
  // The new input emits digits with a leading +. Keep older local strings usable.
  if (!/^\+\d+$/.test(text)) return undefined

  switch (validatePhoneNumberLength(text)) {
    case "TOO_SHORT":
      return "Add more digits after the country code."
    case "TOO_LONG":
      return "Remove extra digits after the country code."
    case "INVALID_LENGTH":
      return "Check the number of digits for this country."
    case "INVALID_COUNTRY":
      return "Choose a supported country code."
    case "NOT_A_NUMBER":
      return "Enter a phone number after the country code."
    default:
      return undefined
  }
}

export function isAcceptablePhoneNumber(value: string): boolean {
  return !phoneNumberError(value)
}
