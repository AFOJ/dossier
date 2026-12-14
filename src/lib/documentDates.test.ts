import { describe, expect, it } from "vitest"
import { formatResumeDate, parseMonth, resolveSectionDateFormat } from "@/lib/documentDates"
import { ApiError } from "@/lib/api"

describe("document dates", () => {
  it("parses saved month formats without guessing ambiguous dates", () => {
    expect(parseMonth("2025-01")).toBe("2025-01")
    expect(parseMonth("January 2025")).toBe("2025-01")
    expect(parseMonth("Jan 2025")).toBe("2025-01")
    expect(parseMonth("January  2025")).toBe("2025-01")
    expect(parseMonth("Jan\t2025")).toBe("2025-01")
    expect(parseMonth("03-2025")).toBe("2025-03")
    expect(parseMonth("Summer 2025")).toBeUndefined()
    expect(parseMonth("03-25/2025")).toBeUndefined()
  })

  it("changes output format while keeping stored month precision", () => {
    expect(formatResumeDate("2025-01", "short")).toBe("Jan 2025")
    expect(formatResumeDate("2025-01", "long")).toBe("January 2025")
    expect(formatResumeDate("2025-01", "year")).toBe("2025")
    expect(formatResumeDate("2025", "long")).toBe("January 2025")
    expect(formatResumeDate("2025", "short")).toBe("Jan 2025")
    expect(() => formatResumeDate("Summer 2025", "long")).toThrow("needs a month and year")
    try {
      formatResumeDate("Summer 2025", "long")
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError)
      expect((error as ApiError).code).toBe("VALIDATION_ERROR")
    }
  })

  it("infers old section formats from saved dates and honours an explicit default", () => {
    const education = (start_date: string, end_date: string) => ({
      type: "education" as const,
      title: "Education",
      institutions: [{ name: "School", degree: "Degree", location: "", start_date, end_date }],
    })
    expect(resolveSectionDateFormat(education("2002", "2006"), "long")).toBe("year")
    expect(resolveSectionDateFormat(education("Jan 2002", "Sep 2006"), "long")).toBe("short")
    expect(resolveSectionDateFormat(education("January 2002", "September 2006"), "short")).toBe(
      "long",
    )
    expect(resolveSectionDateFormat(education("January  2002", "September 2006"), "short")).toBe(
      "long",
    )
    expect(resolveSectionDateFormat(education("2002-01", "2006-09"), "year")).toBe("long")
    expect(
      resolveSectionDateFormat({ ...education("2002", "2006"), date_format: "default" }, "long"),
    ).toBe("long")
    expect(
      resolveSectionDateFormat({ ...education("2002", "2006"), date_format: "short" }, "long"),
    ).toBe("short")
  })

  it("infers formats across dated section types", () => {
    expect(
      resolveSectionDateFormat(
        { type: "list", title: "Awards", items: [{ description: "", date: "2020" }] },
        "long",
      ),
    ).toBe("year")
    expect(
      resolveSectionDateFormat(
        {
          type: "projects",
          title: "Projects",
          projects: [{ name: "A", technologies: [], bullets: [], start_date: "Mar 2020" }],
        },
        "long",
      ),
    ).toBe("short")
    expect(
      resolveSectionDateFormat(
        {
          type: "experience",
          title: "Experience",
          companies: [
            {
              company_name: "A",
              start_date: "2018",
              roles: [{ job_title: "A", start_date: "June 2020", bullets: [] }],
            },
          ],
        },
        "short",
      ),
    ).toBe("long")
  })
})
