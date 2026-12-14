import { DatePickerInput } from "@/components/ui/date-picker"

type Props = {
  value?: string
  onChange: (value: string) => void
}

export function CoverLetterDateInput({ value, onChange }: Readonly<Props>) {
  const [year, month, day] = (value ?? "").split("-").map(Number)
  const selected =
    year &&
    month &&
    day &&
    new Date(year, month - 1, day).getFullYear() === year &&
    new Date(year, month - 1, day).getMonth() === month - 1 &&
    new Date(year, month - 1, day).getDate() === day
      ? new Date(year, month - 1, day)
      : undefined

  return (
    <DatePickerInput
      id="cover-letter-date"
      label="Date"
      className="max-w-none [&_label]:sr-only"
      triggerClassName="w-full"
      value={selected}
      onValueChange={(date) =>
        onChange(
          date
            ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
            : "",
        )
      }
      displayFormat="d MMM yyyy"
      animated={false}
      placeholder="Choose a date"
      clearable
    />
  )
}
