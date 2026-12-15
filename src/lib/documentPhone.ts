import { parsePhoneNumber } from "libphonenumber-js"
import { isValidPhoneNumber } from "libphonenumber-js/max"
import { parseInternationalPhone } from "@/lib/phoneNumber"

export function formatPhoneForDocument(value: string): string {
  const number = parseInternationalPhone(value)
  if (!number) return value

  let parsed = parsePhoneNumber(number)
  if (!parsed) return value

  // Repair a previously saved number only when its repeated calling code is the sole invalid part.
  const callingCode = parsed.countryCallingCode
  if (parsed.nationalNumber.startsWith(callingCode) && !isValidPhoneNumber(number)) {
    const repaired = `+${callingCode}${parsed.nationalNumber.slice(callingCode.length)}`
    if (isValidPhoneNumber(repaired)) parsed = parsePhoneNumber(repaired) ?? parsed
  }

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
