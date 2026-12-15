import { z } from "zod"

export const resumeBulletSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({
    type: z.literal("text-with-title"),
    title: z.string(),
    text: z.string(),
  }),
])

export const resumeProjectSchema = z.object({
  name: z.string().refine((value) => value.trim() !== "", "Project name is required"),
  url: z
    .string()
    .optional()
    .refine(
      (value) => !value?.trim() || z.url().safeParse(value.trim()).success,
      "Must be a valid URL",
    ),
  technologies: z.array(z.string()),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  bullets: z.array(resumeBulletSchema).superRefine((bullets, ctx) => {
    bullets.forEach((bullet, index) => {
      if (!bullet.text.trim())
        ctx.addIssue({
          code: "custom",
          path: [index, "text"],
          message: bullet.type === "text" ? "Bullet cannot be empty" : "Bullet text is required",
        })
      if (bullet.type === "text-with-title" && !bullet.title.trim())
        ctx.addIssue({
          code: "custom",
          path: [index, "title"],
          message: "Bullet heading is required",
        })
    })
  }),
})

export const resumeSectionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("projects"),
    date_format: z.enum(["short", "long", "year", "default"]).optional(),
    title: z.string().refine((value) => value.trim() !== "", "Title is required"),
    projects: z.array(resumeProjectSchema).min(1, "Add at least one project to this section"),
  }),
  z.object({
    type: z.literal("paragraph"),
    title: z.string().min(1, "Title is required"),
    text: z.string(),
  }),
  z.object({
    type: z.literal("education"),
    date_format: z.enum(["short", "long", "year", "default"]).optional(),
    title: z.string().min(1, "Title is required"),
    institutions: z.array(
      z.object({
        name: z.string(),
        degree: z.string(),
        grade: z.string().optional(),
        start_date: z.string(),
        end_date: z.string(),
        location: z.string(),
        paragraph: z.string().optional(),
      }),
    ),
  }),
  z.object({
    type: z.literal("skills"),
    title: z.string().min(1, "Title is required"),
    groups: z.array(
      z.object({
        title: z.string(),
        items: z.array(z.string()),
      }),
    ),
  }),
  z.object({
    type: z.literal("experience"),
    date_format: z.enum(["short", "long", "year", "default"]).optional(),
    title: z.string().min(1, "Title is required"),
    companies: z.array(
      z.object({
        company_name: z.string(),
        company_website: z.url().optional(),
        start_date: z.string(),
        end_date: z.string().optional(),
        roles: z.array(
          z.object({
            job_title: z.string(),
            employment_type: z.string().optional(),
            location: z.string().optional(),
            start_date: z.string().optional(),
            end_date: z.string().optional(),
            bullets: z.array(resumeBulletSchema),
          }),
        ),
      }),
    ),
  }),
  z.object({
    type: z.literal("list"),
    date_format: z.enum(["short", "long", "year", "default"]).optional(),
    title: z.string().min(1, "Title is required"),
    items: z
      .array(
        z.object({
          title: z.string().optional(),
          url: z
            .string()
            .optional()
            .refine((val) => !val || z.url().safeParse(val).success, {
              message: "Must be a valid URL",
            }),
          description: z.string().min(1, "Description is required"),
          date: z.string().optional(),
        }),
      )
      .min(1, "Add at least one item to this section")
      .superRefine((items, ctx) => {
        items.forEach((item, index) => {
          if (item.url && (!item.title || item.title.trim() === "")) {
            ctx.addIssue({
              code: "custom",
              path: [index, "title"],
              message: "Title is required when URL is provided",
            })
          }
          if (!item.description || item.description.trim() === "") {
            ctx.addIssue({
              code: "custom",
              path: [index, "description"],
              message: "Description is required",
            })
          }
        })
      }),
  }),
])

export type ResumeSectionData = z.infer<typeof resumeSectionSchema>

export const linkSchema = z.object({
  label: z.string(),
  url: z.url(),
})

export const contactSchema = z.object({
  full_name: z.string().min(1, "Full name is required"),
  role: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  links: z.array(linkSchema).default([]),
})

export const exportContactSchema = z.object({
  full_name: z.string().min(1),
  role: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  location: z.string().nullable(),
  links: z.array(linkSchema),
})

export const coverLetterExportContactSchema = z.object({
  full_name: z.string(),
  role: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  location: z.string().nullable(),
})

export const appSettingsSchema = z.object({
  appearance: z.object({
    theme: z.enum(["system", "light", "dark"]),
  }),
  documents: z.object({
    defaultSyncProfile: z.boolean(),
    resumeDateFormat: z.enum(["short", "long", "year"]),
    coverLetterDateFormat: z.enum(["short", "long"]),
    defaultResumeTitleFormat: z.string().max(120),
    defaultCoverLetterTitleFormat: z.string().max(120),
  }),
  exports: z.object({
    defaultExportFilenameFormat: z.string().min(1).max(120),
    defaultResumePdfFilenameFormat: z.string().min(1).max(120),
    defaultCoverLetterPdfFilenameFormat: z.string().min(1).max(120),
    defaultPdfFilenameFormat: z.string().min(1).max(120),
    pdfFilenamePattern: z.enum(["shared", "ad-hoc"]),
  }),
})

export type SettingsData = z.infer<typeof appSettingsSchema>

export const tagIdSchema = z.number().int().positive()

export const tagIdsSchema = z
  .array(tagIdSchema)
  .refine((tagIds) => new Set(tagIds).size === tagIds.length, "Tag IDs must be unique")

export const tagSchema = z.object({
  id: tagIdSchema,
  name: z.string().min(1).max(50),
  description: z.string().max(240).optional().nullable(),
  normalizedName: z.string().min(1),
  colour: z.string().regex(/^#?(?:[0-9a-f]{3}|[0-9a-f]{6})$/i),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
})

export const resumeSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().min(1, "Title is required"),
  sections: z.array(resumeSectionSchema),
  createdAt: z.iso.datetime().optional(),
  updatedAt: z.iso.datetime().optional(),
  syncProfile: z.boolean().optional(),
  contact: contactSchema.nullable().optional(),
})

export type ResumeData = z.infer<typeof resumeSchema>

export const resumePayloadSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().min(1, "Title is required"),
  contact: contactSchema.nullable().optional(),
  sections: z.array(resumeSectionSchema),
})

export type ResumePayloadData = z.infer<typeof resumePayloadSchema>

export const coverLetterSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().min(1, "Title is required"),
  subject: z.string().max(160, "Subject must be 160 characters or less").optional().nullable(),
  date: z.string().optional().nullable(),
  body: z.string().min(1, "Body is required"),
  createdAt: z.iso.datetime().optional(),
  updatedAt: z.iso.datetime().optional(),
  syncProfile: z.boolean().optional(),
  contact: contactSchema.nullable().optional(),
})

export type CoverLetterData = z.infer<typeof coverLetterSchema>

export const coverLetterPayloadSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().min(1, "Title is required"),
  subject: z.string().max(160).optional().nullable(),
  date: z.string().optional().nullable(),
  contact: contactSchema.nullable().optional(),
  body: z.string().min(1, "Body is required"),
})

export type CoverLetterPayloadData = z.infer<typeof coverLetterPayloadSchema>
