import { arrayMove } from "@dnd-kit/sortable"
import { useCallback, useMemo, useState } from "react"
import { useForm, useFormContext, type UseFormClearErrors } from "react-hook-form"
import { useNavigate } from "react-router-dom"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { useToast } from "@/components/toast"
import { useSettingsHydration } from "@/hooks/useSettingsHydration"
import type { Profile } from "@/db/db"
import { createResume } from "@/db/resume"
import { DEFAULT_SETTINGS, type Settings } from "@/db/settings"
import { renderTitle } from "@/lib/titleFormat"
import { parseMonth } from "@/lib/documentDates"
import { savedPhoneNumberError } from "@/lib/phoneNumber"

import { releaseUnsavedChangesGuard } from "@/lib/unsavedChangesGuard"

import { useUndoHistory } from "@/hooks/useUndoHistory"
import { resumeSectionSchema, type ResumeSectionData } from "@/db/schemas"
import {
  describeSectionsChange,
  replaySections,
  sectionsSignature,
} from "@/pages/resumes/create/hooks/sectionsHistory"

const isMonthValue = (value: string) => parseMonth(value) !== undefined
const isMonthOrYear = (value: string) => /^\d{4}$/.test(value.trim()) || isMonthValue(value)
const endDatePrecedesStart = (start: string, end: string) => {
  const startMonth = parseMonth(start)
  const endMonth = parseMonth(end)
  return startMonth && endMonth
    ? endMonth < startMonth
    : (endMonth?.slice(0, 4) ?? end.trim()) < (startMonth?.slice(0, 4) ?? start.trim())
}

export const createResumeFormSchema = (savedPhone?: string) =>
  z
    .object({
      title: z.string().min(1, "Title is required"),
      tagIds: z.array(z.number().int().positive()),
      syncProfile: z.boolean(),
      fullName: z.string().optional(),
      jobTitle: z.string().optional(),
      location: z.string().optional(),
      phone: z.string().optional(),
      email: z.string().optional(),
      socials: z.array(
        z.object({
          label: z.string(),
          url: z.string(),
        }),
      ),
      sections: z.array(resumeSectionSchema),
    })
    .superRefine((data, ctx) => {
      if (data.syncProfile) {
        return
      }

      const phoneMessage = savedPhoneNumberError(data.phone ?? "", savedPhone)
      if (phoneMessage) {
        ctx.addIssue({ code: "custom", path: ["phone"], message: phoneMessage })
      }

      if ((data.fullName ?? "").trim() === "") {
        ctx.addIssue({
          code: "custom",
          path: ["fullName"],
          message: "Full name is required",
        })
      }

      const email = data.email ?? ""
      if (email !== "" && !z.email().safeParse(email).success) {
        ctx.addIssue({
          code: "custom",
          path: ["email"],
          message: "Invalid email address",
        })
      }

      data.socials.forEach((social, index) => {
        if (social.label.trim() === "") {
          ctx.addIssue({
            code: "custom",
            path: ["socials", index, "label"],
            message: "Label is required",
          })
        }

        if (!z.url().safeParse(social.url).success) {
          ctx.addIssue({
            code: "custom",
            path: ["socials", index, "url"],
            message: "Must be a valid URL",
          })
        }
      })
    })
    .superRefine((data, ctx) => {
      const addSectionIssue = (
        sectionIndex: number,
        path: (string | number)[],
        message: string,
      ) => {
        ctx.addIssue({
          code: "custom",
          path: ["sections", sectionIndex, ...path],
          message,
        })
      }

      data.sections.forEach((section, sectionIndex) => {
        switch (section.type) {
          case "paragraph": {
            if (section.text.trim() === "") {
              addSectionIssue(sectionIndex, ["text"], "Paragraph cannot be empty")
            }
            break
          }

          case "education": {
            if (section.institutions.length === 0) {
              addSectionIssue(
                sectionIndex,
                ["institutions"],
                "Add at least one school to this section",
              )
            }

            section.institutions.forEach((institution, institutionIndex) => {
              for (const field of ["start_date", "end_date"] as const) {
                const value = institution[field]
                if (
                  value.trim() &&
                  !(field === "end_date" && value === "In progress") &&
                  !isMonthOrYear(value)
                ) {
                  addSectionIssue(
                    sectionIndex,
                    ["institutions", institutionIndex, field],
                    "Choose a month and year",
                  )
                }
              }
              if (institution.start_date.trim() && !institution.end_date.trim()) {
                addSectionIssue(
                  sectionIndex,
                  ["institutions", institutionIndex, "end_date"],
                  "Choose an end date or mark in progress",
                )
              }
              if (institution.name.trim() === "") {
                addSectionIssue(
                  sectionIndex,
                  ["institutions", institutionIndex, "name"],
                  "School is required",
                )
              }
              if (institution.degree.trim() === "") {
                addSectionIssue(
                  sectionIndex,
                  ["institutions", institutionIndex, "degree"],
                  "Degree is required",
                )
              }
            })
            break
          }

          case "skills": {
            if (section.groups.length === 0) {
              addSectionIssue(
                sectionIndex,
                ["groups"],
                "Add at least one skill group to this section",
              )
            }

            section.groups.forEach((group, groupIndex) => {
              if (group.title.trim() === "") {
                addSectionIssue(
                  sectionIndex,
                  ["groups", groupIndex, "title"],
                  "Group title is required",
                )
              }
              if (group.items.length === 0) {
                addSectionIssue(
                  sectionIndex,
                  ["groups", groupIndex, "items"],
                  "Add at least one skill",
                )
              }
            })
            break
          }

          case "experience": {
            if (section.companies.length === 0) {
              addSectionIssue(
                sectionIndex,
                ["companies"],
                "Add at least one company to this section",
              )
            }

            section.companies.forEach((company, companyIndex) => {
              if (company.company_name.trim() === "") {
                addSectionIssue(
                  sectionIndex,
                  ["companies", companyIndex, "company_name"],
                  "Company is required",
                )
              }

              if (company.roles.length === 0) {
                addSectionIssue(
                  sectionIndex,
                  ["companies", companyIndex, "roles"],
                  "Add at least one role to this company",
                )
              }

              if (!isMonthOrYear(company.start_date)) {
                addSectionIssue(
                  sectionIndex,
                  ["companies", companyIndex, "start_date"],
                  "Start date is required",
                )
              }

              if (company.end_date !== undefined && !isMonthOrYear(company.end_date)) {
                addSectionIssue(
                  sectionIndex,
                  ["companies", companyIndex, "end_date"],
                  "End date is required",
                )
              }

              if (
                company.end_date !== undefined &&
                isMonthOrYear(company.end_date) &&
                isMonthOrYear(company.start_date) &&
                endDatePrecedesStart(company.start_date, company.end_date)
              ) {
                addSectionIssue(
                  sectionIndex,
                  ["companies", companyIndex, "end_date"],
                  "End date cannot be before start date",
                )
              }

              company.roles.forEach((role, roleIndex) => {
                if (role.job_title.trim() === "") {
                  addSectionIssue(
                    sectionIndex,
                    ["companies", companyIndex, "roles", roleIndex, "job_title"],
                    "Job title is required",
                  )
                }

                const hasStart = (role.start_date ?? "").trim() !== ""
                if (hasStart && !isMonthOrYear(role.start_date!)) {
                  addSectionIssue(
                    sectionIndex,
                    ["companies", companyIndex, "roles", roleIndex, "start_date"],
                    "Choose a month and year",
                  )
                }
                const endDateIsNonEmptyInvalid =
                  role.end_date !== undefined &&
                  role.end_date !== "" &&
                  !isMonthOrYear(role.end_date)
                const hasValidEnd =
                  role.end_date !== undefined &&
                  role.end_date !== "" &&
                  isMonthOrYear(role.end_date)

                if (endDateIsNonEmptyInvalid) {
                  addSectionIssue(
                    sectionIndex,
                    ["companies", companyIndex, "roles", roleIndex, "end_date"],
                    "End date is required",
                  )
                } else if (role.end_date === "" && hasStart) {
                  addSectionIssue(
                    sectionIndex,
                    ["companies", companyIndex, "roles", roleIndex, "end_date"],
                    "End date is required",
                  )
                } else if (!hasStart && hasValidEnd) {
                  addSectionIssue(
                    sectionIndex,
                    ["companies", companyIndex, "roles", roleIndex, "start_date"],
                    "Start date is required when an end date is set",
                  )
                } else if (
                  hasStart &&
                  hasValidEnd &&
                  role.end_date !== undefined &&
                  role.start_date !== undefined &&
                  isMonthOrYear(role.start_date) &&
                  isMonthOrYear(role.end_date) &&
                  endDatePrecedesStart(role.start_date, role.end_date)
                ) {
                  addSectionIssue(
                    sectionIndex,
                    ["companies", companyIndex, "roles", roleIndex, "end_date"],
                    "End date cannot be before start date",
                  )
                }

                role.bullets.forEach((bullet, bulletIndex) => {
                  if (bullet.type === "text") {
                    if (bullet.text.trim() === "") {
                      addSectionIssue(
                        sectionIndex,
                        [
                          "companies",
                          companyIndex,
                          "roles",
                          roleIndex,
                          "bullets",
                          bulletIndex,
                          "text",
                        ],
                        "Bullet cannot be empty",
                      )
                    }
                    return
                  }

                  if (bullet.title.trim() === "") {
                    addSectionIssue(
                      sectionIndex,
                      [
                        "companies",
                        companyIndex,
                        "roles",
                        roleIndex,
                        "bullets",
                        bulletIndex,
                        "title",
                      ],
                      "Bullet heading is required",
                    )
                  }
                  if (bullet.text.trim() === "") {
                    addSectionIssue(
                      sectionIndex,
                      [
                        "companies",
                        companyIndex,
                        "roles",
                        roleIndex,
                        "bullets",
                        bulletIndex,
                        "text",
                      ],
                      "Bullet text is required",
                    )
                  }
                })
              })
            })
            break
          }

          case "projects": {
            section.projects.forEach((project, projectIndex) => {
              if (project.start_date?.trim() && !isMonthOrYear(project.start_date)) {
                addSectionIssue(
                  sectionIndex,
                  ["projects", projectIndex, "start_date"],
                  "Choose a month and year",
                )
              }
              if (
                project.end_date?.trim() &&
                !["Present", "In progress"].includes(project.end_date) &&
                !isMonthOrYear(project.end_date)
              ) {
                addSectionIssue(
                  sectionIndex,
                  ["projects", projectIndex, "end_date"],
                  "Choose a month and year",
                )
              }
            })
            break
          }

          case "list": {
            if (section.items.length === 0) {
              addSectionIssue(sectionIndex, ["items"], "Add at least one item to this section")
            }

            section.items.forEach((item, itemIndex) => {
              if (item.date?.trim() && !isMonthOrYear(item.date)) {
                addSectionIssue(
                  sectionIndex,
                  ["items", itemIndex, "date"],
                  "Choose a month and year",
                )
              }
              if (item.url && (!item.title || item.title.trim() === "")) {
                addSectionIssue(
                  sectionIndex,
                  ["items", itemIndex, "title"],
                  "Title is required when URL is provided",
                )
              }
              if (!item.description || item.description.trim() === "") {
                addSectionIssue(
                  sectionIndex,
                  ["items", itemIndex, "description"],
                  "Description is required",
                )
              }
              if (item.url && !z.url().safeParse(item.url).success) {
                addSectionIssue(sectionIndex, ["items", itemIndex, "url"], "Must be a valid URL")
              }
            })
            break
          }
        }
      })
    })

export const resumeFormSchema = createResumeFormSchema()

export type ResumeFormData = z.infer<typeof resumeFormSchema>

export function useResumeFieldContext() {
  return useFormContext<ResumeFormData>()
}

export interface ParagraphSectionErrors {
  type: "paragraph"
  title?: { message: string }
  text?: { message: string }
}

export interface EducationInstitutionErrors {
  name?: { message: string }
  degree?: { message: string }
  grade?: { message: string }
  start_date?: { message: string }
  end_date?: { message: string }
  location?: { message: string }
  paragraph?: { message: string }
}

export interface EducationSectionErrors {
  type: "education"
  title?: { message: string }
  institutions?: EducationInstitutionErrors[] & { message?: string }
}

export interface SkillGroupErrors {
  title?: { message: string }
  items?: { message: string }
}

export interface SkillsSectionErrors {
  type: "skills"
  title?: { message: string }
  groups?: SkillGroupErrors[] & { message?: string }
}

export interface BulletErrors {
  title?: { message: string }
  text?: { message: string }
}

export interface ExperienceRoleErrors {
  job_title?: { message: string }
  employment_type?: { message: string }
  location?: { message: string }
  start_date?: { message: string }
  end_date?: { message: string }
  bullets?: BulletErrors[] & { message?: string }
}

export interface ExperienceCompanyErrors {
  company_name?: { message: string }
  company_website?: { message: string }
  start_date?: { message: string }
  end_date?: { message: string }
  roles?: ExperienceRoleErrors[] & { message?: string }
}

export interface ExperienceSectionErrors {
  type: "experience"
  title?: { message: string }
  companies?: ExperienceCompanyErrors[] & { message?: string }
}

export interface ProjectErrors {
  name?: { message: string }
  url?: { message: string }
  start_date?: { message: string }
  end_date?: { message: string }
  technologies?: { message?: string; [index: number]: { message?: string } }
  bullets?: BulletErrors[] & { message?: string }
}
export interface ProjectsSectionErrors {
  type: "projects"
  title?: { message: string }
  projects?: ProjectErrors[] & { message?: string }
}

export interface ListItemErrors {
  title?: { message: string }
  url?: { message: string }
  description?: { message: string }
  date?: { message: string }
}

export interface ListSectionErrors {
  type: "list"
  title?: { message: string }
  items?: ListItemErrors[] & { message?: string }
}

export type SectionErrors =
  | ParagraphSectionErrors
  | EducationSectionErrors
  | SkillsSectionErrors
  | ExperienceSectionErrors
  | ListSectionErrors
  | ProjectsSectionErrors

export function getSectionErrors(errors: unknown, sectionIndex: number): SectionErrors | undefined {
  const nodes = errors as { sections?: SectionErrors[] } | undefined
  return nodes?.sections?.[sectionIndex]
}

export type SectionType = ResumeSectionData["type"]

type SectionsApi = {
  setValue: (name: "sections", value: FormSection[], options?: object) => void
  getValues: (name: "sections") => FormSection[]
  clearErrors: UseFormClearErrors<ResumeFormData>
  record: (label: string, sections: FormSection[]) => void
}

export function createSectionMutations({ setValue, getValues, clearErrors, record }: SectionsApi) {
  // Every structural action lands here, and so does every keystroke. The key
  // signature is what separates them: editing text cannot change the tree's
  // shape, so only real adds, deletes and reorders are worth recording.
  const mutateSections = (mutate: (sections: FormSection[]) => FormSection[]) => {
    const before = getValues("sections")
    const after = mutate(before)

    if (sectionsSignature(before) !== sectionsSignature(after)) {
      record(describeSectionsChange(before, after), before)
    }

    setValue("sections", after, { shouldDirty: true })
  }

  return {
    addSection: (type: SectionType) => {
      mutateSections((sections) => [...sections, DEFAULT_SECTIONS[type]()])
    },
    removeSection: (index: number) => {
      mutateSections((sections) => sections.filter((_, i) => i !== index))
      clearErrors(`sections.${index}`)
    },
    reorderSection: (fromIndex: number, targetIndex: number) => {
      mutateSections((sections) => {
        if (
          fromIndex < 0 ||
          fromIndex >= sections.length ||
          targetIndex < 0 ||
          targetIndex >= sections.length ||
          fromIndex === targetIndex
        ) {
          return sections
        }

        return arrayMove(sections, fromIndex, targetIndex)
      })
    },
    updateSection: (index: number, section: ResumeSectionData) => {
      mutateSections((sections) =>
        sections.map((current, i) =>
          i === index ? ({ ...section, _key: current._key } as FormSection) : current,
        ),
      )
    },
  }
}

export type WithKey<T extends object> = T & { _key: string }

export type FormSection = WithKey<ResumeSectionData>

export const withKey = <T extends object>(value: T): T & { _key: string } =>
  ({
    ...value,
    _key: crypto.randomUUID(),
  }) as WithKey<T>

export function itemKey(item: unknown, index: number): string {
  const key = (item as { _key?: unknown })._key
  const hasValidKey = typeof key === "string" && key.length > 0

  if (!hasValidKey && import.meta.env.DEV) {
    throw new Error(
      `Resume list item at index ${index} is missing a valid _key. Editors must merge into the existing item (onChange({ ...item, ...patch })) rather than rebuilding it, or wrap the replacement in replaceKeyed.`,
    )
  }

  return hasValidKey ? key : String(index)
}

export function replaceKeyed<T>(items: readonly T[], index: number, next: T): T[] {
  return items.map((current, i) =>
    i === index ? ({ ...next, _key: itemKey(current, i) } as T) : current,
  )
}

const DEFAULT_SECTIONS: Record<SectionType, () => FormSection> = {
  projects: () =>
    withKey({
      type: "projects",
      date_format: "default",
      title: "Projects",
      projects: [withKey({ name: "", technologies: [], bullets: [] })],
    }),
  paragraph: () => withKey({ type: "paragraph", title: "", text: "" }),
  education: () =>
    withKey({ type: "education", date_format: "default", title: "", institutions: [] }),
  skills: () =>
    withKey({
      type: "skills",
      title: "",
      groups: [withKey({ title: "", items: [] })],
    }),
  experience: () =>
    withKey({
      type: "experience",
      date_format: "default",
      title: "",
      companies: [
        withKey({
          company_name: "",
          start_date: "",
          end_date: undefined,
          roles: [],
        }),
      ],
    }),
  list: () =>
    withKey({
      type: "list",
      date_format: "default",
      title: "",
      items: [withKey({ title: "", url: "", description: "", date: "" })],
    }),
}

export function emptyContactValues() {
  return {
    fullName: "",
    jobTitle: "",
    location: "",
    phone: "",
    email: "",
    socials: [] as { label: string; url: string }[],
  }
}

function toContactValues(profile: Profile) {
  return {
    fullName: profile.full_name,
    jobTitle: profile.role ?? "",
    location: profile.location ?? "",
    phone: profile.phone ?? "",
    email: profile.email ?? "",
    socials: profile.links.map((link) => ({
      label: link.label,
      url: link.url,
    })),
  }
}

export function useCreateResumeForm(
  profile?: Profile,
  settings: Settings = DEFAULT_SETTINGS,
  settingsLoaded = true,
) {
  const toast = useToast()
  const navigate = useNavigate()
  const [isSubmitting, setIsSubmitting] = useState(false)

  const form = useForm<ResumeFormData>({
    resolver: zodResolver(resumeFormSchema),
    defaultValues: {
      // Left empty here and filled by the effect below: settings are read
      // asynchronously, so a default value computed at useForm() time would
      // capture the placeholder rather than the stored format.
      title: "",
      tagIds: [],
      syncProfile: settings.documents.defaultSyncProfile,
      ...(profile
        ? toContactValues(profile)
        : {
            fullName: "",
            jobTitle: "",
            location: "",
            phone: "",
            email: "",
            socials: [],
          }),
      sections: [],
    },
  })

  const { setValue, getValues, clearErrors } = form

  const hydrate = useCallback(
    (setUnlessTouched: (name: "syncProfile" | "title", value: unknown) => void) => {
      setUnlessTouched("syncProfile", settings.documents.defaultSyncProfile)
      setUnlessTouched(
        "title",
        settings.documents.defaultResumeTitleFormat.trim()
          ? renderTitle(settings.documents.defaultResumeTitleFormat, { profile })
          : "",
      )
    },
    [profile, settings.documents.defaultResumeTitleFormat, settings.documents.defaultSyncProfile],
  )

  useSettingsHydration({ form, settingsLoaded, hydrate })

  const history = useUndoHistory<FormSection[]>({
    // The form's declared type predates `_key`; at runtime sections are keyed.
    read: () => getValues("sections") as FormSection[],
    apply: (sections) => {
      setValue("sections", replaySections(sections, getValues("sections") as FormSection[]), {
        shouldDirty: true,
      })
      // A snapshot carries no error state, and undo shifts indices, so the old
      // paths no longer describe the same sections. Errors re-derive on the next
      // interaction or submit.
      clearErrors("sections")
    },
  })
  const { record, clear: clearHistory } = history

  const { addSection, removeSection, reorderSection, updateSection } = useMemo(
    () => createSectionMutations({ setValue, getValues, clearErrors, record }),
    [setValue, getValues, clearErrors, record],
  )

  const setSyncProfile = useCallback(
    (sync: boolean) => {
      setValue("syncProfile", sync, { shouldDirty: true, shouldTouch: true })

      if (sync && profile) {
        // Turning sync back on discards local edits in favour of the profile.
        Object.entries(toContactValues(profile)).forEach(([key, value]) => {
          ;(
            form as unknown as {
              setValue: (name: string, value: unknown) => void
            }
          ).setValue(key, value)
        })
      }
    },
    [form, profile, setValue],
  )

  const onSubmit = form.handleSubmit(async (data) => {
    try {
      setIsSubmitting(true)
      form.clearErrors("root")

      const contact = data.syncProfile
        ? null
        : {
            full_name: data.fullName ?? "",
            email: data.email || null,
            phone: data.phone || null,
            location: data.location || null,
            links: data.socials,
            role: data.jobTitle || null,
          }

      await createResume(data.title, data.sections, {
        tagIds: data.tagIds,
        syncProfile: data.syncProfile,
        contact,
      })

      toast.success("Resume created", `"${data.title}" has been created.`)
      clearHistory()
      releaseUnsavedChangesGuard()
      navigate("/app/resumes")
    } catch (error) {
      form.setError("root", {
        type: "manual",
        message: "Failed to create resume. Please try again.",
      })
      toast.error("Failed to create resume", "Please try again.")

      console.error("Failed to create resume:", error)
    } finally {
      setIsSubmitting(false)
    }
  })

  return {
    form,
    onSubmit,
    isSubmitting,
    isDirty: form.formState.isDirty,
    formError: form.formState.errors.root?.message,
    addSection,
    removeSection,
    reorderSection,
    updateSection,
    setSyncProfile,
    undo: history.undo,
    redo: history.redo,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
  }
}
