import { describe, expect, it } from "vitest"
import { resumeFormSchema } from "./useCreateResumeForm"

const education = (start_date: string, end_date: string) => ({
  title: "CV",
  tagIds: [],
  syncProfile: true,
  socials: [],
  sections: [
    {
      type: "education",
      title: "Education",
      institutions: [
        { name: "School", degree: "Degree", grade: "", location: "", start_date, end_date },
      ],
    },
  ],
})

describe("education dates", () => {
  it("allows no dates or an end date alone", () => {
    expect(resumeFormSchema.safeParse(education("", "")).success).toBe(true)
    expect(resumeFormSchema.safeParse(education("", "2025")).success).toBe(true)
  })

  it("requires an end date or progress when a start date is set", () => {
    expect(resumeFormSchema.safeParse(education("2021", "")).success).toBe(false)
    expect(resumeFormSchema.safeParse(education("2021", "In progress")).success).toBe(true)
    expect(resumeFormSchema.safeParse(education("2021", "2025")).success).toBe(true)
  })
})
