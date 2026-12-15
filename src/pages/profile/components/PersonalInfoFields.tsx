import { Controller } from "react-hook-form"
import { Field, Input } from "@/components/ui"
import { PhoneNumberInput } from "@/components/ui/PhoneNumberInput"
import { useProfileFieldContext } from "@/pages/profile/schema"

export function PersonalInfoFields() {
  const {
    register,
    control,
    formState: { errors },
  } = useProfileFieldContext()

  return (
    <div className="grid gap-4">
      <Field label="Full name" inputId="fullName" required error={errors.fullName?.message}>
        <Input id="fullName" placeholder="John Doe" {...register("fullName")} />
      </Field>

      <Field label="Job Title" inputId="job-title">
        <Input id="job-title" placeholder="Farmer" {...register("jobTitle")} />
      </Field>

      <Field label="Location" inputId="location">
        <Input id="location" placeholder="London, UK" {...register("location")} />
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Phone" inputId="phone" error={errors.phone?.message}>
          <Controller
            name="phone"
            control={control}
            render={({ field }) => (
              <PhoneNumberInput
                id="phone"
                value={field.value ?? ""}
                onChange={field.onChange}
                onBlur={field.onBlur}
                inputRef={field.ref}
                invalid={Boolean(errors.phone)}
              />
            )}
          />
        </Field>

        <Field label="Email" inputId="email" error={errors.email?.message}>
          <Input id="email" type="email" placeholder="john@doe.com" {...register("email")} />
        </Field>
      </div>
    </div>
  )
}
