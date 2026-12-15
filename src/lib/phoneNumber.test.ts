import { describe, expect, it } from "vitest"
import {
  formatPhoneForDocument,
  isAcceptablePhoneNumber,
  parseInternationalPhone,
  phoneNumberError,
} from "./phoneNumber"

describe("phone number formatting", () => {
  it("normalises international input for storage", () => {
    expect(parseInternationalPhone("+44 7700 900123")).toBe("+447700900123")
  })

  it("adds country spacing to document output", () => {
    expect(formatPhoneForDocument("+447700900123")).toBe("+44 7700 900123")
  })

  it("leaves older local numbers unchanged", () => {
    expect(formatPhoneForDocument("555-0100")).toBe("555-0100")
  })

  it("rejects incomplete new numbers without invalidating older formats", () => {
    expect(isAcceptablePhoneNumber("+44")).toBe(false)
    expect(isAcceptablePhoneNumber("+447700900123")).toBe(true)
    expect(isAcceptablePhoneNumber("555-0100")).toBe(true)
    expect(isAcceptablePhoneNumber("+1 (555) 000-0000")).toBe(true)
  })

  it("explains why a country-coded number cannot be used", () => {
    expect(phoneNumberError("+1434")).toBe("Add more digits after the country code.")
    expect(phoneNumberError("+144444444444444")).toBe("Remove extra digits after the country code.")
    expect(phoneNumberError("+14343434343")).toBeUndefined()
  })
})
