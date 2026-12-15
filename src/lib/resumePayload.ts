import type { Resume } from "@/db/db"
import { getSettings } from "@/db/settings"
import {
  formatResumeDate,
  resolveSectionDateFormat,
  type ResumeDateFormat,
} from "@/lib/documentDates"
import { getProfile } from "@/db/profile"
import { formatPhoneForDocument } from "@/lib/documentPhone"
import type {
  ExperienceCompanyRoleBullet,
  ResumeSection,
  ResumeProject,
  SkillGroup,
} from "@/db/types"

export interface ResumePayloadLink {
  label: string
  url: string
}

export interface ResumePayloadContact {
  full_name: string
  role?: string
  email?: string
  phone?: string
  location?: string
  links?: ResumePayloadLink[]
}

interface WithOptionalTitle {
  title?: string
}

export interface ResumePayloadExperienceRole {
  job_title: string
  employment_type?: string
  location?: string
  start_date?: string
  end_date?: string
  bullets: ExperienceCompanyRoleBullet[]
}

export interface ResumePayloadInstitution {
  name: string
  degree: string
  grade?: string
  start_date?: string
  end_date?: string
  location?: string
  paragraph?: string
}

export interface ResumePayloadExperienceCompany {
  company_name: string
  company_website?: string
  start_date?: string
  end_date: string | null
  roles: ResumePayloadExperienceRole[]
}

export interface ResumePayloadListItem {
  title?: string
  url?: string
  description: string
  date?: string
}

export type ResumePayloadSection =
  | { type: "projects"; title: string; projects: ResumeProject[] }
  | ({ type: "paragraph"; text: string } & WithOptionalTitle)
  | ({
      type: "education"
      institutions: ResumePayloadInstitution[]
    } & WithOptionalTitle)
  | ({ type: "skills"; groups: SkillGroup[] } & WithOptionalTitle)
  | ({
      type: "experience"
      companies: ResumePayloadExperienceCompany[]
    } & WithOptionalTitle)
  | ({
      type: "list"
      items: ResumePayloadListItem[]
    } & WithOptionalTitle)

export interface ResumePayload {
  title: string
  contact?: ResumePayloadContact
  sections: ResumePayloadSection[]
}

export async function toResumePayload(
  resume: Resume,
  format?: ResumeDateFormat,
): Promise<ResumePayload> {
  const resolvedFormat = format ?? (await getSettings()).documents.resumeDateFormat
  const contact =
    resume.syncProfile === false ? resume.contact : ((await getProfile()) ?? resume.contact)

  return {
    title: resume.title.trim(),
    contact: toContactPayload(contact),
    sections: resume.sections.map((section) => toSectionPayload(section, resolvedFormat)),
  }
}

function toContactPayload(contact: Resume["contact"]): ResumePayloadContact | undefined {
  if (!contact) {
    return undefined
  }

  const fullName = contact.full_name.trim()
  if (!fullName) {
    return undefined
  }

  const payload: ResumePayloadContact = { full_name: fullName }

  const role = cleanOptional(contact.role)
  const email = cleanOptional(contact.email)
  const phone = cleanOptional(contact.phone)
  const location = cleanOptional(contact.location)

  if (role) {
    payload.role = role
  }
  if (email) {
    payload.email = email
  }
  if (phone) {
    payload.phone = formatPhoneForDocument(phone)
  }
  if (location) {
    payload.location = location
  }

  const links = (contact.links ?? [])
    .map((link) => ({ label: link.label.trim(), url: link.url.trim() }))
    .filter((link) => link.label && link.url)

  if (links.length > 0) {
    payload.links = links
  }

  return payload
}

function cleanOptional(value: string | null | undefined): string | undefined {
  if (!value) {
    return undefined
  }
  const trimmed = value.trim()
  if (trimmed.length < 1) {
    return undefined
  }
  return trimmed
}

function toSectionPayload(
  section: ResumeSection,
  defaultFormat: ResumeDateFormat,
): ResumePayloadSection {
  const format = resolveSectionDateFormat(section, defaultFormat)
  switch (section.type) {
    case "paragraph": {
      return {
        ...cleanTitle(section),
        type: "paragraph",
        text: section.text,
      }
    }
    case "education": {
      return {
        ...cleanTitle(section),
        type: "education",
        institutions: section.institutions.map((inst) => ({
          name: inst.name.trim(),
          degree: inst.degree.trim(),
          grade: cleanOptional(inst.grade),
          start_date: formatResumeDate(inst.start_date, format),
          end_date:
            inst.end_date === "In progress"
              ? "In progress"
              : formatResumeDate(inst.end_date, format),
          location: cleanOptional(inst.location),
          paragraph: cleanOptional(inst.paragraph),
        })),
      }
    }
    case "skills": {
      return {
        ...cleanTitle(section),
        type: "skills",
        groups: section.groups
          .map((group) => ({
            title: group.title.trim(),
            items: group.items.map((item) => item.trim()).filter(Boolean),
          }))
          .filter((group) => group.items.length > 0),
      }
    }
    case "experience": {
      return {
        ...cleanTitle(section),
        type: "experience",
        companies: section.companies.map((company) => {
          const startDate = formatResumeDate(company.start_date, format)
          const companyEndDate =
            company.end_date === undefined && !!company.start_date
              ? "Present"
              : (formatResumeDate(company.end_date, format) ?? null)
          return {
            company_name: company.company_name.trim(),
            company_website: cleanOptional(company.company_website),
            start_date: startDate,
            end_date: companyEndDate,
            roles: company.roles.map((role) => ({
              job_title: role.job_title.trim(),
              employment_type: cleanOptional(role.employment_type),
              location: cleanOptional(role.location),
              start_date: formatResumeDate(role.start_date, format),
              end_date:
                role.end_date === undefined && !!role.start_date
                  ? "Present"
                  : formatResumeDate(role.end_date, format),
              bullets: role.bullets.map((bullet) =>
                bullet.type === "text"
                  ? { type: bullet.type, text: bullet.text }
                  : {
                      type: bullet.type,
                      title: bullet.title,
                      text: bullet.text,
                    },
              ),
            })),
          }
        }),
      }
    }
    case "projects": {
      return {
        type: "projects",
        title: section.title.trim(),
        projects: section.projects.map((project) => ({
          name: project.name.trim(),
          url: cleanOptional(project.url),
          technologies: project.technologies.map((technology) => technology.trim()).filter(Boolean),
          start_date: formatResumeDate(project.start_date, format),
          end_date: ["Present", "In progress"].includes(cleanOptional(project.end_date) ?? "")
            ? cleanOptional(project.start_date)
              ? "Present"
              : "In progress"
            : formatResumeDate(project.end_date, format),
          bullets: project.bullets.map((bullet) =>
            bullet.type === "text"
              ? { type: "text", text: bullet.text }
              : { type: "text-with-title", title: bullet.title, text: bullet.text },
          ),
        })),
      }
    }
    case "list": {
      return {
        ...cleanTitle(section),
        type: "list",
        items: section.items.map((item) => ({
          title: cleanOptional(item.title),
          url: cleanOptional(item.url),
          description: item.description.trim(),
          date: formatResumeDate(item.date, format),
        })),
      }
    }
  }
}

function cleanTitle(section: ResumeSection): WithOptionalTitle {
  const title = "title" in section ? section.title : undefined

  if (typeof title === "string") {
    const cleaned = cleanOptional(title)
    if (cleaned) {
      return { title: cleaned }
    }
  }

  return {}
}
