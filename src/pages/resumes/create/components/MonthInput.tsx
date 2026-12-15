import { DatePickerInput, createCalendarDate } from "@/components/ui/date-picker"
import { parseMonth } from "@/lib/documentDates"
import { useSectionDateFormat } from "./DateFormatContext"

type Props = {
  id: string
  label: string
  value?: string
  onChange: (value: string) => void
  error?: string
  disabled?: boolean
  yearOnly?: boolean
}

export function MonthInput({
  id,
  label,
  value,
  onChange,
  error,
  disabled,
  yearOnly,
}: Readonly<Props>) {
  const sectionFormat = useSectionDateFormat()
  const parsed = parseMonth(value)
  const year = /^\d{4}$/.test(value?.trim() ?? "") ? Number(value!.trim()) : undefined
  const selected = parsed
    ? createCalendarDate(Number(parsed.slice(0, 4)), Number(parsed.slice(5)) - 1)
    : year
      ? createCalendarDate(year, 0)
      : undefined
  const legacy = value?.trim() && !parsed && !year
  const displayYearOnly =
    (yearOnly ?? sectionFormat === "year") && error !== "End date cannot be before start date"

  return (
    <div>
      <DatePickerInput
        id={id}
        label={label}
        className="max-w-none [&_label]:sr-only"
        value={selected}
        onValueChange={(date) =>
          onChange(
            date
              ? displayYearOnly
                ? `${String(date.getFullYear()).padStart(4, "0")}-${parsed?.slice(5) ?? "01"}`
                : `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}`
              : "",
          )
        }
        displayFormat={
          displayYearOnly ? "yyyy" : sectionFormat === "long" ? "MMMM yyyy" : "MMM yyyy"
        }
        granularity={displayYearOnly ? "year" : "month"}
        animated={false}
        placeholder={displayYearOnly ? "Choose a year" : "Choose a month"}
        disabled={disabled}
        invalid={Boolean(error)}
        clearable
        hasClearableValue={Boolean(legacy)}
        triggerClassName="w-full"
        calendarProps={{ "aria-label": label }}
      />
      {legacy && (
        <p className="mt-1 text-xs text-amber-700">Saved date: {value}. Choose a new date.</p>
      )}
    </div>
  )
}
