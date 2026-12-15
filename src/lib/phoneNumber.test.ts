import { describe, expect, it } from "vitest"
import { isAcceptablePhoneNumber, parseInternationalPhone, phoneNumberError } from "./phoneNumber"
import { formatPhoneForDocument } from "./documentPhone"

describe("phone number formatting", () => {
  it("normalises international input for storage", () => {
    expect(parseInternationalPhone("+44 7700 900123")).toBe("+447700900123")
  })

  it("adds country spacing to document output", () => {
    expect(formatPhoneForDocument("+447700900123")).toBe("+44 7700 900123")
  })

  it("keeps national punctuation without adding a trunk prefix", () => {
    expect(formatPhoneForDocument("+14343434343")).toBe("+1 (434) 343-4343")
    expect(formatPhoneForDocument("+33123456789")).toBe("+33 1 23 45 67 89")
    expect(formatPhoneForDocument("+819012345678")).toBe("+81 90-1234-5678")
    expect(formatPhoneForDocument("+61293744000")).toBe("+61 (2) 9374 4000")
  })

  it("repairs a saved number with a repeated calling code in the PDF", () => {
    expect(formatPhoneForDocument("+2342347040248050")).toBe("+234 704 024 8050")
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
