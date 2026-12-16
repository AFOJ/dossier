import { useCallback, useState } from "react"
import { useForm } from "react-hook-form"
import { useNavigate } from "react-router-dom"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { useToast } from "@/components/toast"
import { useSettingsHydration } from "@/hooks/useSettingsHydration"
import type { Profile } from "@/db/db"
import { createCoverLetter } from "@/db/coverLetter"
import { isCoverLetterBodyEmpty, sanitizeCoverLetterBody } from "@/lib/coverLetterBody"
import { isValidCoverLetterDate } from "@/lib/coverLetterDate"
import { DEFAULT_SETTINGS, type Settings } from "@/db/settings"
import { releaseUnsavedChangesGuard } from "@/lib/unsavedChangesGuard"
import { renderTitle } from "@/lib/titleFormat"
import { savedPhoneNumberError } from "@/lib/phoneNumber"

export const createCoverLetterFormSchema = (savedPhone?: string) =>
  z
    .object({
      title: z.string().min(1, "Title is required"),
      tagIds: z.array(z.number().int().positive()),
      subject: z.string().max(160, "Subject must be 160 characters or less").optional(),
      date: z.string().optional(),
      body: z.string().min(1, "Body is required"),
      syncProfile: z.boolean(),
      fullName: z.string().optional(),
      jobTitle: z.string().optional(),
      location: z.string().optional(),
      phone: z.string().optional(),
      email: z.string().optional(),
    })
    .superRefine((data, ctx) => {
      if (isCoverLetterBodyEmpty(data.body ?? "")) {
        ctx.addIssue({
          code: "custom",
          path: ["body"],
          message: "Body cannot be empty",
        })
      }

      if ((data.date ?? "").trim() !== "" && !isValidCoverLetterDate(data.date ?? "")) {
        ctx.addIssue({
          code: "custom",
          path: ["date"],
          message: "Invalid date",
        })
      }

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
    })

export const coverLetterFormSchema = createCoverLetterFormSchema()

export type CoverLetterFormData = z.infer<typeof coverLetterFormSchema>

export function emptyContactValues() {
  return {
    fullName: "",
    jobTitle: "",
    location: "",
    phone: "",
    email: "",
  }
}

export function profileToContactValues(profile: Profile) {
  return {
    fullName: profile.full_name,
    jobTitle: profile.role ?? "",
    location: profile.location ?? "",
    phone: profile.phone ?? "",
    email: profile.email ?? "",
  }
}

export function useCreateCoverLetterForm(
  profile?: Profile,
  settings: Settings = DEFAULT_SETTINGS,
  settingsLoaded = true,
) {
  const toast = useToast()
  const navigate = useNavigate()
  const [isSubmitting, setIsSubmitting] = useState(false)

  const form = useForm<CoverLetterFormData>({
    resolver: zodResolver(coverLetterFormSchema),
    defaultValues: {
      title: "",
      tagIds: [],
      subject: "",
      date: "",
      body: "",
      syncProfile: settings.documents.defaultSyncProfile,
      ...(profile ? profileToContactValues(profile) : emptyContactValues()),
    },
  })

  const { setValue } = form

  const hydrate = useCallback(
    (setUnlessTouched: (name: "syncProfile" | "title", value: unknown) => void) => {
      setUnlessTouched("syncProfile", settings.documents.defaultSyncProfile)
      setUnlessTouched(
        "title",
        settings.documents.defaultCoverLetterTitleFormat.trim()
          ? renderTitle(settings.documents.defaultCoverLetterTitleFormat, { profile })
          : "",
      )
    },
    [
      profile,
      settings.documents.defaultCoverLetterTitleFormat,
      settings.documents.defaultSyncProfile,
    ],
  )

  useSettingsHydration({ form, settingsLoaded, hydrate })

  const setSyncProfile = useCallback(
    (sync: boolean) => {
      setValue("syncProfile", sync, { shouldDirty: true, shouldTouch: true })

      if (sync && profile) {
        Object.entries(profileToContactValues(profile)).forEach(([key, value]) => {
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
            role: data.jobTitle || null,
          }

      await createCoverLetter(
        {
          title: data.title,
          subject: data.subject?.trim() ? data.subject.trim() : null,
          date: data.date?.trim() ? data.date.trim() : null,
          body: sanitizeCoverLetterBody(data.body),
        },
        {
          tagIds: data.tagIds,
          syncProfile: data.syncProfile,
          contact,
        },
      )

      // Reset to the current values so the form reads as pristine; the
      // unsaved-changes guard would otherwise block the redirect below.
      // Reset first so the form reads as pristine. The unsaved-changes guard reads
      // isDirty when the router evaluates the redirect, so it has to be false
      // by then rather than released by a bypass flag that unwinds too early.
      releaseUnsavedChangesGuard()
      toast.success("Cover letter created", `"${data.title}" has been created.`)
      navigate("/app/cover-letters")
    } catch (error) {
      form.setError("root", {
        type: "manual",
        message: "Failed to create cover letter. Please try again.",
      })
      toast.error("Failed to create cover letter", "Please try again.")

      console.error("Failed to create cover letter:", error)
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
    setSyncProfile,
  }
}
