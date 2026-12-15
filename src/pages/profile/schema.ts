import { z } from "zod"
import { useFormContext } from "react-hook-form"
import { savedPhoneNumberError } from "@/lib/phoneNumber"

export const createProfileSchema = (savedPhone?: string) =>
  z.object({
    fullName: z
      .string()
      .min(1, "Full name is required")
      .min(2, "Full name must be at least 2 characters"),
    location: z.string().optional(),
    jobTitle: z.string().optional(),
    phone: z
      .string()
      .superRefine((value, ctx) => {
        const message = savedPhoneNumberError(value, savedPhone)
        if (message) ctx.addIssue({ code: "custom", message })
      })
      .optional(),
    email: z.email("Invalid email address").or(z.literal("")),
    socials: z.array(
      z.object({
        label: z.string().min(1, "Label is required"),
        url: z.url("Must be a valid URL"),
      }),
    ),
  })

export const profileSchema = createProfileSchema()

export type ProfileFormData = z.infer<typeof profileSchema>

export function useProfileFieldContext() {
  return useFormContext<ProfileFormData>()
}
