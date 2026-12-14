import type {
  SectionErrors,
  ProjectsSectionErrors,
  ParagraphSectionErrors,
  EducationSectionErrors,
  SkillsSectionErrors,
  ExperienceSectionErrors,
  ListSectionErrors,
  ListItemErrors,
  EducationInstitutionErrors,
  SkillGroupErrors,
  BulletErrors,
  ExperienceRoleErrors,
  ExperienceCompanyErrors,
} from "@/pages/resumes/create/hooks/useCreateResumeForm"
import type { ResumePayload } from "@/lib/resumePayload"
import type { CoverLetterPayload } from "@/lib/coverLetterPayload"

const DEFAULT_API_BASE_URL = "http://localhost:3000/"
const ERROR_MESSAGES = {
  NETWORK_ERROR: "Could not reach the server. Check your connection and try again.",
  PREPARATION_ERROR: "Something went wrong while preparing the PDF. Please try again.",
  VALIDATION_ERROR: "Some document fields are invalid. Review them and try again.",
  MALFORMED_REQUEST: "The document could not be sent. Please try again.",
  REQUEST_TOO_LARGE: "This document is too large to process. Please shorten it and try again.",
  COMPILE_ERROR: "Could not generate the PDF. Please try again.",
  COMPILE_BUSY: "PDF generation is busy. Please try again shortly.",
  NOT_FOUND: "The requested service was not found.",
  INTERNAL_ERROR: "Something went wrong on the server. Please try again.",
} as const

function getApiBaseUrl(): string {
  return (import.meta.env.VITE_API_BASE_URL ?? DEFAULT_API_BASE_URL).replace(/\/+$/, "")
}

export type ApiErrorCode = keyof typeof ERROR_MESSAGES

export type ApiErrorDetail = { path: string; message: string } | string

export class ApiError extends Error {
  code: ApiErrorCode
  details: ApiErrorDetail[]

  constructor(code: ApiErrorCode, message: string, details: ApiErrorDetail[]) {
    super(message)
    this.name = "ApiError"
    this.code = code
    this.details = details
  }
}

interface ErrorEnvelope {
  error?: {
    code?: unknown
    message?: unknown
    details?: unknown
  }
}

/**
 * Renders a resume payload to PDF via the backend.
 *
 * POST /api/resumes/process -> application/pdf on success, an error envelope
 * `{ error: { code, message, details } }` for any non-2xx response.
 */
export async function processResume(payload: ResumePayload): Promise<Blob> {
  let response: Response

  try {
    response = await fetch(`${getApiBaseUrl()}/api/resumes/process`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new ApiError("NETWORK_ERROR", ERROR_MESSAGES.NETWORK_ERROR, [])
  }

  if (!response.ok) {
    throw await toApiError(response)
  }

  try {
    return await response.blob()
  } catch {
    throw new ApiError("NETWORK_ERROR", ERROR_MESSAGES.NETWORK_ERROR, [])
  }
}

export async function processCoverLetter(payload: CoverLetterPayload): Promise<Blob> {
  let response: Response

  try {
    response = await fetch(`${getApiBaseUrl()}/api/cover-letters/process`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new ApiError("NETWORK_ERROR", ERROR_MESSAGES.NETWORK_ERROR, [])
  }

  if (!response.ok) {
    throw await toApiError(response)
  }

  try {
    return await response.blob()
  } catch {
    throw new ApiError("NETWORK_ERROR", ERROR_MESSAGES.NETWORK_ERROR, [])
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  let envelope: ErrorEnvelope

  try {
    envelope = (await response.json()) as ErrorEnvelope
  } catch {
    return new ApiError("INTERNAL_ERROR", ERROR_MESSAGES.INTERNAL_ERROR, [])
  }

  const code = normalizeCode(envelope?.error?.code)
  const details =
    code === "VALIDATION_ERROR" && Array.isArray(envelope?.error?.details)
      ? envelope.error.details.filter(
          (detail): detail is ApiErrorDetail =>
            typeof detail === "object" &&
            detail !== null &&
            "path" in detail &&
            typeof detail.path === "string" &&
            "message" in detail &&
            typeof detail.message === "string" &&
            isKnownValidationDetail(detail.path, detail.message),
        )
      : []

  return new ApiError(code, ERROR_MESSAGES[code], details)
}

const VALIDATION_MESSAGE =
  /^(must be (?:string|array|object|null)|must be a real calendar date|must match pattern|must NOT have fewer than 1 characters|must NOT have fewer items|must NOT have additional properties|must be equal to constant|must match (?:exactly one schema in oneOf|a schema in anyOf)|must have required property '[a-z_]+')$/
const VALIDATION_PATH = /^(?:\/(?:[a-z_]+|\d+))*$/

function isKnownValidationDetail(path: string, message: string): boolean {
  return VALIDATION_PATH.test(path) && VALIDATION_MESSAGE.test(message)
}

function normalizeCode(value: unknown): ApiErrorCode {
  if (
    value === "VALIDATION_ERROR" ||
    value === "MALFORMED_REQUEST" ||
    value === "REQUEST_TOO_LARGE" ||
    value === "COMPILE_ERROR" ||
    value === "COMPILE_BUSY" ||
    value === "NOT_FOUND" ||
    value === "INTERNAL_ERROR"
  ) {
    return value
  }

  return "INTERNAL_ERROR"
}

/** Formats an ApiError into a single human-readable sentence. */
export function formatApiError(error: ApiError): string {
  if (error.code !== "VALIDATION_ERROR") return ERROR_MESSAGES[error.code]
  const firstDetail = error.details[0]

  if (typeof firstDetail === "string") {
    return `${ERROR_MESSAGES.VALIDATION_ERROR} (${firstDetail.trim()})`
  }

  if (firstDetail) {
    return `${ERROR_MESSAGES.VALIDATION_ERROR} (${firstDetail.path}: ${firstDetail.message})`
  }

  return ERROR_MESSAGES.VALIDATION_ERROR
}

const MAX_ERROR_LINES = 5

/** Messages emitted while a JSON Schema oneOf tries unrelated variants. */
const CASCADE_MESSAGE = /oneOf|additional propert|equal to constant|required property/i

/**
 * Turns error details into short, actionable lines for display.
 *
 * JSON Schema oneOf validators emit misleading cascade noise ("must match
 * exactly one schema", failed attempts on the section root), so those are
 * filtered first; if that leaves nothing, the raw details are shown instead.
 * Compiler output is never shown to the user, including responses from older servers.
 */
export function getErrorFeedback(error: ApiError): string[] {
  if (error.code !== "VALIDATION_ERROR") return [ERROR_MESSAGES[error.code]]
  const objectDetails = error.details.filter(
    (detail): detail is { path: string; message: string } => typeof detail === "object",
  )

  if (objectDetails.length > 0) {
    const lines = collectDetailLines(objectDetails)
    if (lines.length > 0) {
      return lines
    }

    const unfiltered = collectDetailLines(objectDetails, false)
    if (unfiltered.length > 0) {
      return unfiltered
    }
  }

  const stringDetails = error.details.filter(
    (detail): detail is string => typeof detail === "string",
  )

  if (stringDetails.length > 0) {
    return [stringDetails[0].trim()]
  }

  return [ERROR_MESSAGES.VALIDATION_ERROR]
}

export function getPreviewErrorDisplay(error: ApiError): {
  heading: string
  feedback: string[]
} {
  const feedback = getErrorFeedback(error)
  const heading = feedback.some((line) => line.trim() === error.message.trim())
    ? "Could not prepare preview"
    : error.message

  return { heading, feedback }
}

function collectDetailLines(
  details: { path: string; message: string }[],
  skipCascade = true,
): string[] {
  const lines: string[] = []

  const relevant = skipCascade ? details.filter((d) => !CASCADE_MESSAGE.test(d.message)) : details

  for (const detail of relevant.sort(
    (a, b) => b.path.split("/").length - a.path.split("/").length,
  )) {
    const line = `${detail.path}: ${detail.message}`
    if (!lines.includes(line)) {
      lines.push(line)
    }
    if (lines.length >= MAX_ERROR_LINES) {
      break
    }
  }

  return lines
}

/**
 * Parses flat API validation error details (with JSON pointer paths)
 * into the nested SectionErrors structure expected by the form components.
 *
 * Backend format:
 *   { path: "/sections/0/institutions/1/name", message: "..." }
 *
 * Frontend format:
 *   SectionErrors[] with discriminated union by section type
 */
export function parseApiValidationErrors(
  details: { path: string; message: string }[],
): SectionErrors[] {
  const sections: SectionErrors[] = []

  for (const detail of details) {
    const path = detail.path
    const message = detail.message

    // Parse JSON pointer: /sections/0/institutions/1/name
    const segments = path.split("/").filter(Boolean)
    if (segments[0] !== "sections") continue

    const sectionIndex = parseInt(segments[1], 10)
    if (isNaN(sectionIndex)) continue

    while (sections.length <= sectionIndex) {
      sections.push({ type: "paragraph", title: undefined, text: undefined })
    }

    const fieldPath = segments.slice(2) // e.g., ['institutions', '1', 'name']
    const sectionErrors = buildSectionErrors(fieldPath, message)

    sections[sectionIndex] = mergeSectionErrors(sections[sectionIndex], sectionErrors)
  }

  return sections
}

function buildSectionErrors(path: string[], message: string): Partial<SectionErrors> {
  if (path.length === 0) return {}

  const [field, ...rest] = path

  switch (field) {
    case "title":
      return { title: { message } }

    case "text":
      return { text: { message } }

    case "projects": {
      const projects = [] as NonNullable<ProjectsSectionErrors["projects"]>
      if (rest.length === 0) projects.message = message
      else {
        const index = Number(rest[0])
        if (!Number.isInteger(index) || index < 0) return {}
        const project: Record<string, unknown> = {}
        const field = rest[1]
        if (!field) return {}
        if ((field === "bullets" || field === "technologies") && rest[2] !== undefined) {
          const nested = [] as unknown[] & { message?: string }
          const nestedIndex = Number(rest[2])
          if (!Number.isInteger(nestedIndex) || nestedIndex < 0) return {}
          nested[nestedIndex] = rest[3] ? { [rest[3]]: { message } } : { message }
          project[field] = nested
        } else if (field === "bullets" || field === "technologies") {
          project[field] = Object.assign([], { message })
        } else project[field] = { message }
        projects[index] = project
      }
      return { type: "projects", projects }
    }
    case "institutions": {
      const index = parseInt(rest[0], 10)
      const subField = rest[1]
      if (isNaN(index) || !subField) return {}

      const institutionErrors: EducationInstitutionErrors = {}
      institutionErrors[subField as keyof EducationInstitutionErrors] = {
        message,
      }

      const arr = Array.from({ length: index + 1 }, (_, i) =>
        i === index ? { ...institutionErrors } : {},
      ) as EducationInstitutionErrors[]
      // Add message property to array for section-level error
      ;(arr as EducationInstitutionErrors[] & { message?: string }).message = undefined

      return {
        type: "education",
        institutions: arr,
      }
    }

    case "groups": {
      const index = parseInt(rest[0], 10)
      const subField = rest[1]
      if (isNaN(index) || !subField) return {}

      const groupErrors: SkillGroupErrors = {}
      groupErrors[subField as keyof SkillGroupErrors] = { message }

      const arr = Array.from({ length: index + 1 }, (_, i) =>
        i === index ? { ...groupErrors } : {},
      ) as SkillGroupErrors[]
      ;(arr as SkillGroupErrors[] & { message?: string }).message = undefined

      return {
        type: "skills",
        groups: arr,
      }
    }

    case "companies": {
      const companyIndex = parseInt(rest[0], 10)
      if (isNaN(companyIndex)) return {}

      const companyField = rest[1]
      if (!companyField) return {}

      // Company-level field (company_name, company_website, start_date, end_date)
      if (!rest[2]) {
        const companyErrors: ExperienceCompanyErrors = {}
        ;(companyErrors as Record<string, { message: string }>)[companyField] = {
          message,
        }

        const arr = Array.from({ length: companyIndex + 1 }, (_, i) =>
          i === companyIndex ? { ...companyErrors } : {},
        ) as ExperienceCompanyErrors[]
        ;(arr as ExperienceCompanyErrors[] & { message?: string }).message = undefined

        return {
          type: "experience",
          companies: arr,
        }
      }

      const roleIndex = parseInt(rest[2], 10)
      if (isNaN(roleIndex)) return {}

      const roleField = rest[3]
      if (!roleField) return {}

      // Role-level field (job_title, employment_type, location, start_date, end_date)
      if (!rest[4]) {
        const roleErrors: ExperienceRoleErrors = {}
        ;(roleErrors as Record<string, { message: string }>)[roleField] = {
          message,
        }

        const rolesArr = Array.from({ length: roleIndex + 1 }, (_, j) =>
          j === roleIndex ? { ...roleErrors } : {},
        ) as ExperienceRoleErrors[]
        ;(rolesArr as ExperienceRoleErrors[] & { message?: string }).message = undefined

        const companiesArr = Array.from({ length: companyIndex + 1 }, (_, i) =>
          i === companyIndex
            ? {
                roles: rolesArr as ExperienceRoleErrors[] & { message?: string },
                message: undefined,
              }
            : ({} as ExperienceCompanyErrors),
        ) as ExperienceCompanyErrors[]
        ;(
          companiesArr as ExperienceCompanyErrors[] & {
            message?: string
          }
        ).message = undefined

        return {
          type: "experience",
          companies: companiesArr,
        }
      }

      const bulletIndex = parseInt(rest[4], 10)
      if (isNaN(bulletIndex)) return {}

      const bulletField = rest[5]
      if (!bulletField) return {}

      const bulletErrors: BulletErrors = {}
      ;(bulletErrors as Record<string, { message: string }>)[bulletField] = {
        message,
      }

      const bulletsArr = Array.from({ length: bulletIndex + 1 }, (_, k) =>
        k === bulletIndex ? { ...bulletErrors } : {},
      ) as BulletErrors[]
      ;(bulletsArr as BulletErrors[] & { message?: string }).message = undefined

      const rolesArr = Array.from({ length: roleIndex + 1 }, (_, j) =>
        j === roleIndex
          ? {
              bullets: bulletsArr as BulletErrors[] & { message?: string },
              message: undefined,
            }
          : ({} as ExperienceRoleErrors),
      ) as ExperienceRoleErrors[]
      ;(rolesArr as ExperienceRoleErrors[] & { message?: string }).message = undefined

      const companiesArr = Array.from({ length: companyIndex + 1 }, (_, i) =>
        i === companyIndex
          ? {
              roles: rolesArr as ExperienceRoleErrors[] & { message?: string },
              message: undefined,
            }
          : ({} as ExperienceCompanyErrors),
      ) as ExperienceCompanyErrors[]
      ;(
        companiesArr as ExperienceCompanyErrors[] & {
          message?: string
        }
      ).message = undefined

      return {
        type: "experience",
        companies: companiesArr,
      }
    }

    case "items": {
      const itemIndex = parseInt(rest[0], 10)
      const subField = rest[1]
      if (isNaN(itemIndex) || !subField) return {}

      const itemErrors: ListItemErrors = {}
      itemErrors[subField as keyof ListItemErrors] = { message }

      const arr = Array.from({ length: itemIndex + 1 }, (_, i) =>
        i === itemIndex ? { ...itemErrors } : {},
      ) as ListItemErrors[]
      ;(arr as ListItemErrors[] & { message?: string }).message = undefined

      return {
        type: "list",
        items: arr,
      }
    }
  }

  return {}
}

function mergeSectionErrors(
  existing: SectionErrors,
  incoming: Partial<SectionErrors>,
): SectionErrors {
  // If incoming has a type, use it (it's more specific)
  const type = incoming.type ?? existing.type

  // Helper to merge arrays of objects with message
  // Using a simple object type to avoid generic constraint issues
  const mergeArray = (
    existingArr: (Record<string, unknown> & { message?: string })[] | undefined,
    incomingArr: (Record<string, unknown> & { message?: string })[] | undefined,
  ): (Record<string, unknown> & { message?: string })[] | undefined => {
    if (!incomingArr) return existingArr
    if (!existingArr) return incomingArr

    const maxLen = Math.max(existingArr.length, incomingArr.length)
    const result = Array.from({ length: maxLen }, (_, i) => {
      const e = existingArr[i] ?? {}
      const inc = incomingArr[i] ?? {}
      return { ...e, ...inc }
    }) as (Record<string, unknown> & { message?: string })[]

    // Preserve message property on array
    const existingMsg = (existingArr as { message?: string }).message
    const incomingMsg = (incomingArr as { message?: string }).message
    ;(result as { message?: string }).message = incomingMsg ?? existingMsg

    return result
  }

  switch (type) {
    case "projects": {
      const existingProjectErrors = existing as ProjectsSectionErrors
      const incomingProjectErrors = incoming as Partial<ProjectsSectionErrors>
      const merge = (left: unknown, right: unknown): unknown => {
        if (right === undefined) return left
        if (left === undefined) return right
        if (
          typeof left !== "object" ||
          left === null ||
          typeof right !== "object" ||
          right === null
        )
          return right
        const result = (Array.isArray(left) || Array.isArray(right) ? [] : {}) as Record<
          string,
          unknown
        >
        const existingFields = left as Record<string, unknown>,
          incomingFields = right as Record<string, unknown>
        for (const key of new Set([...Object.keys(existingFields), ...Object.keys(incomingFields)]))
          result[key] = merge(existingFields[key], incomingFields[key])
        return result
      }
      return {
        type: "projects",
        title: incomingProjectErrors.title ?? existingProjectErrors.title,
        projects: merge(
          existingProjectErrors.projects,
          incomingProjectErrors.projects,
        ) as ProjectsSectionErrors["projects"],
      }
    }
    case "paragraph": {
      const e = existing as ParagraphSectionErrors
      const inc = incoming as Partial<ParagraphSectionErrors>
      return {
        type: "paragraph",
        title: inc.title ?? e.title,
        text: inc.text ?? e.text,
      }
    }

    case "education": {
      const e = existing as EducationSectionErrors
      const inc = incoming as Partial<EducationSectionErrors>
      return {
        type: "education",
        title: inc.title ?? e.title,
        institutions: mergeArray(
          e.institutions as (Record<string, unknown> & { message?: string })[] | undefined,
          inc.institutions as (Record<string, unknown> & { message?: string })[] | undefined,
        ) as EducationInstitutionErrors[] & { message?: string },
      }
    }

    case "skills": {
      const e = existing as SkillsSectionErrors
      const inc = incoming as Partial<SkillsSectionErrors>
      return {
        type: "skills",
        title: inc.title ?? e.title,
        groups: mergeArray(
          e.groups as (Record<string, unknown> & { message?: string })[] | undefined,
          inc.groups as (Record<string, unknown> & { message?: string })[] | undefined,
        ) as SkillGroupErrors[] & { message?: string },
      }
    }

    case "experience": {
      const e = existing as ExperienceSectionErrors
      const inc = incoming as Partial<ExperienceSectionErrors>
      return {
        type: "experience",
        title: inc.title ?? e.title,
        companies: mergeArray(
          e.companies as (Record<string, unknown> & { message?: string })[] | undefined,
          inc.companies as (Record<string, unknown> & { message?: string })[] | undefined,
        ) as ExperienceCompanyErrors[] & { message?: string },
      }
    }

    case "list": {
      const e = existing as ListSectionErrors
      const inc = incoming as Partial<ListSectionErrors>
      return {
        type: "list",
        title: inc.title ?? e.title,
        items: mergeArray(
          e.items as (Record<string, unknown> & { message?: string })[] | undefined,
          inc.items as (Record<string, unknown> & { message?: string })[] | undefined,
        ) as ListItemErrors[] & { message?: string },
      }
    }
  }
}
