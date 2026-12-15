import { describe, expect, it } from "vitest"
import {
  inferPastedInternationalPhone,
  isAcceptablePhoneNumber,
  parseInternationalPhone,
  phoneNumberError,
} from "./phoneNumber"
import { formatPhoneForDocument } from "./documentPhone"
import { createProfileSchema, profileSchema } from "@/pages/profile/schema"
import { createCoverLetterFormSchema } from "@/pages/cover-letters/create/hooks/useCreateCoverLetterForm"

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
    expect(isAcceptablePhoneNumber("+")).toBe(false)
    expect(isAcceptablePhoneNumber("+44")).toBe(false)
    expect(isAcceptablePhoneNumber("+447700900123")).toBe(true)
    expect(isAcceptablePhoneNumber("555-0100")).toBe(true)
    expect(isAcceptablePhoneNumber("+1 (555) 000-0000")).toBe(true)
  })

  it("keeps an unchanged saved number during unrelated profile edits", () => {
    const data = {
      fullName: "Ada Lovelace",
      location: "London",
      jobTitle: "Engineer",
      phone: "+44",
      email: "",
      socials: [],
    }
    expect(createProfileSchema("+44").safeParse(data).success).toBe(true)
    expect(createProfileSchema("+44").safeParse({ ...data, phone: "+45" }).success).toBe(false)
  })

  it("ignores hidden synced contact phone validation", () => {
    const data = {
      title: "Letter",
      tagIds: [],
      body: "Hello",
      syncProfile: true,
      phone: "+44",
    }
    expect(createCoverLetterFormSchema().safeParse(data).success).toBe(true)
    expect(
      createCoverLetterFormSchema().safeParse({ ...data, syncProfile: false, fullName: "Ada" })
        .success,
    ).toBe(false)
  })

  it("explains why a country-coded number cannot be used", () => {
    expect(phoneNumberError("+1434")).toBe("Add more digits after the country code.")
    expect(phoneNumberError("+144444444444444")).toBe("This phone number has too many digits.")
    expect(phoneNumberError("+14343434343")).toBeUndefined()
  })

  it("infers a pasted calling code but retains ordinary local numbers", () => {
    expect(inferPastedInternationalPhone("234 704 024 8050", "US")).toBe("+2347040248050")
    expect(inferPastedInternationalPhone("2347040248050", "NG")).toBe("+2347040248050")
    expect(inferPastedInternationalPhone("434-343-4343", "US")).toBeUndefined()
    expect(inferPastedInternationalPhone("2334704024805", "NG")).toBe("+2334704024805")
  })

  it("reports the detected country when a pasted number is too long", () => {
    expect(phoneNumberError("+2334704024805")).toBe("This number has too many digits for Ghana.")
    expect(phoneNumberError("+2342334704024805")).toBe(
      "This starts with +233 (Ghana), but +234 (Nigeria) is selected.",
    )
  })

  it("rejects a typed number that repeats the selected calling code", () => {
    expect(phoneNumberError("+2342347040248050")).toBe(
      "The calling code is already selected. Remove it from the number.",
    )
    expect(
      profileSchema.safeParse({
        fullName: "Ada Lovelace",
        location: "",
        jobTitle: "",
        phone: "+2342347040248050",
        email: "",
        socials: [],
      }).success,
    ).toBe(false)
  })
})
