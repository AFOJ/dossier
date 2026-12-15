import {
  getCountryCallingCode,
  parsePhoneNumber as parseInputPhoneNumber,
  type Country,
} from "react-phone-number-input"
import { parsePhoneNumberFromString, validatePhoneNumberLength } from "libphonenumber-js"
import { isValidPhoneNumber } from "libphonenumber-js/max"

const countryNames = new Intl.DisplayNames(["en"], { type: "region" })

export function parseInternationalPhone(value: string | null | undefined): string | undefined {
  const text = value?.trim()
  if (!text?.startsWith("+")) return undefined
  return parseInputPhoneNumber(text)?.number
}

export function inferPastedInternationalPhone(
  value: string,
  selectedCountry: Country,
): string | undefined {
  const text = value.trim()
  if (!/^[\d\s().-]+$/.test(text)) return undefined

  const digits = text.replace(/\D/g, "")
  const candidate = `+${digits}`
  const parsed = parseInputPhoneNumber(candidate)
  if (!parsed?.country || validatePhoneNumberLength(candidate) === "TOO_SHORT") return undefined

  const selectedNumber = `+${getCountryCallingCode(selectedCountry)}${digits}`
  return isValidPhoneNumber(selectedNumber) ? undefined : parsed.number
}

export function phoneNumberError(value: string): string | undefined {
  const text = value.trim()
  if (text === "+") return "Enter a phone number after the country code."
  // The new input emits digits with a leading +. Keep older local strings usable.
  if (!/^\+\d+$/.test(text)) return undefined

  const parsed = parsePhoneNumberFromString(text)
  if (parsed?.nationalNumber.startsWith(parsed.countryCallingCode) && !isValidPhoneNumber(text)) {
    const withoutRepeatedCode = `+${parsed.countryCallingCode}${parsed.nationalNumber.slice(parsed.countryCallingCode.length)}`
    if (isValidPhoneNumber(withoutRepeatedCode)) {
      return "The calling code is already selected. Remove it from the number."
    }
  }

  const lengthError = validatePhoneNumberLength(text)
  if (parsed?.country && !lengthError && !isValidPhoneNumber(text)) {
    const otherCountry = parseInputPhoneNumber(`+${parsed.nationalNumber}`)
    if (
      otherCountry?.country &&
      otherCountry.country !== parsed.country &&
      validatePhoneNumberLength(otherCountry.number) !== "TOO_SHORT"
    ) {
      return `This starts with +${otherCountry.countryCallingCode} (${countryNames.of(otherCountry.country)}), but +${parsed.countryCallingCode} (${countryNames.of(parsed.country)}) is selected.`
    }
  }

  switch (lengthError) {
    case "TOO_SHORT":
      return "Add more digits after the country code."
    case "TOO_LONG":
      return parsed?.country
        ? `This number has too many digits for ${countryNames.of(parsed.country)}.`
        : "This phone number has too many digits."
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

export function savedPhoneNumberError(value: string, savedValue?: string): string | undefined {
  return value === savedValue ? undefined : phoneNumberError(value)
}

export function isAcceptablePhoneNumber(value: string): boolean {
  return !phoneNumberError(value)
}
