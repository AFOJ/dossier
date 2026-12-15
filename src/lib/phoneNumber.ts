import { parsePhoneNumber as parseInputPhoneNumber } from "react-phone-number-input"
import { parsePhoneNumber, validatePhoneNumberLength } from "libphonenumber-js"

export function parseInternationalPhone(value: string | null | undefined): string | undefined {
  const text = value?.trim()
  if (!text?.startsWith("+")) return undefined
  return parseInputPhoneNumber(text)?.number
}

export function formatPhoneForDocument(value: string): string {
  const number = parseInternationalPhone(value)
  if (!number) return value

  const parsed = parsePhoneNumber(number)
  if (!parsed) return value

  const national = parsed.formatNational()
  const nationalDigits = national.replace(/\D/g, "")
  if (!nationalDigits.endsWith(parsed.nationalNumber)) return parsed.formatInternational()

  // The library supplies the local punctuation; remove only digits used as a national prefix.
  let prefixDigits = nationalDigits.length - parsed.nationalNumber.length
  const local = national
    .replace(/\d/g, (digit) => (prefixDigits-- > 0 ? "" : digit))
    .replace(/\(\s*\)/g, "")
    .trim()
  return `+${parsed.countryCallingCode} ${local}`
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
