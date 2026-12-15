export type ResumeDateFormat = "short" | "long" | "year"
import type { ResumeSection } from "@/db/types"
import { ApiError } from "@/lib/api"

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

export function getSectionDates(section: ResumeSection): (string | undefined)[] {
  switch (section.type) {
    case "education":
      return section.institutions.flatMap((item) => [item.start_date, item.end_date])
    case "experience":
      return section.companies.flatMap((company) => [
        company.start_date,
        company.end_date,
        ...company.roles.flatMap((role) => [role.start_date, role.end_date]),
      ])
    case "projects":
      return section.projects.flatMap((item) => [item.start_date, item.end_date])
    case "list":
      return section.items.map((item) => item.date)
    default:
      return []
  }
}

export function resolveSectionDateFormat(
  section: ResumeSection,
  defaultFormat: ResumeDateFormat,
): ResumeDateFormat {
  if ("date_format" in section) {
    if (section.date_format === "default") return defaultFormat
    if (section.date_format) return section.date_format
  }

  const dates = getSectionDates(section).map((value) => value?.trim() ?? "")
  const months = dates
    .filter((value) => parseMonth(value))
    .map((value) => value.replace(/\s+/g, " "))
  if (
    months.some((value) =>
      MONTHS.some((month) => value.toLowerCase().startsWith(`${month.toLowerCase()} `)),
    )
  )
    return "long"
  if (
    months.some(
      (value) =>
        MONTHS.some((month) =>
          value.toLowerCase().startsWith(`${month.slice(0, 3).toLowerCase()} `),
        ) || /^Sept /i.test(value),
    )
  )
    return "short"
  if (months.length) return defaultFormat === "year" ? "long" : defaultFormat
  if (dates.some((value) => /^\d{4}$/.test(value))) return "year"
  return defaultFormat
}

export function parseMonth(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  const text = value.trim()
  const iso = /^(\d{4})-(0[1-9]|1[0-2])(?:-\d{2})?$/.exec(text)
  if (iso) return `${iso[1]}-${iso[2]}`
  const numeric = /^(0?[1-9]|1[0-2])[-/](\d{4})$/.exec(text)
  if (numeric) return `${numeric[2]}-${numeric[1].padStart(2, "0")}`
  const named = /^([A-Za-z]+)\s+(\d{4})$/.exec(text)
  if (named) {
    const index = MONTHS.findIndex(
      (month) =>
        month.toLowerCase() === named[1].toLowerCase() ||
        month.slice(0, 3).toLowerCase() === named[1].toLowerCase() ||
        (month === "September" && named[1].toLowerCase() === "sept"),
    )
    if (index >= 0) return `${named[2]}-${String(index + 1).padStart(2, "0")}`
  }
  return undefined
}

export function formatResumeDate(
  value: string | null | undefined,
  format: ResumeDateFormat,
): string | undefined {
  if (!value?.trim()) return undefined
  if (/^\d{4}$/.test(value.trim())) {
    const year = value.trim()
    return format === "year" ? year : `${format === "short" ? "Jan" : "January"} ${year}`
  }
  const month = parseMonth(value)
  if (!month)
    throw new ApiError(
      "VALIDATION_ERROR",
      `Saved date "${value}" needs a month and year before this document can be processed.`,
      [],
    )
  const [year, number] = month.split("-")
  if (format === "year") return year
  const name = MONTHS[Number(number) - 1]
  return `${format === "short" ? name.slice(0, 3) : name} ${year}`
}
