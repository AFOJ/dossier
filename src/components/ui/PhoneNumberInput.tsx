import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react"
import { Combobox } from "@base-ui/react/combobox"
import PhoneInput from "react-phone-number-input/input"
import {
  getCountryCallingCode,
  getCountries,
  isSupportedCountry,
  parsePhoneNumber,
  type Country,
} from "react-phone-number-input"
import { AsYouType } from "libphonenumber-js"
import { inferPastedInternationalPhone, parseInternationalPhone } from "@/lib/phoneNumber"
import { cn } from "@/utils"

type PhoneNumberInputProps = {
  id: string
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  disabled?: boolean
  invalid?: boolean
  inputRef?: (node: HTMLInputElement | null) => void
}

const countryNames = new Intl.DisplayNames(["en"], { type: "region" })
const countries = getCountries().map((country) => ({
  value: country,
  label: countryNames.of(country) ?? country,
  callingCode: `+${getCountryCallingCode(country)}`,
}))

function flag(country: Country): string {
  return String.fromCodePoint(...[...country].map((letter) => letter.charCodeAt(0) + 127397))
}

function CountryCodeSelect({
  value,
  onChange,
  disabled,
}: {
  value: Country
  onChange: (country: Country) => void
  disabled?: boolean
}) {
  const code = `+${getCountryCallingCode(value)}`
  const selected = countries.find((country) => country.value === value) ?? null

  return (
    <Combobox.Root
      items={countries}
      value={selected}
      onValueChange={(country) => {
        if (country?.value) onChange(country.value)
      }}
      itemToStringLabel={(country) => `${country.label} ${country.callingCode} ${country.value}`}
      isItemEqualToValue={(first, second) => first.value === second.value}
    >
      <Combobox.Trigger
        type="button"
        aria-label="Country calling code"
        disabled={disabled}
        className="flex min-h-[42px] min-w-[98px] shrink-0 items-center justify-center gap-1.5 border-r border-gray-300 px-2.5 text-sm font-medium leading-none text-gray-900 hover:bg-gray-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-600 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span aria-hidden="true" className="text-base leading-none">
          {flag(value)}
        </span>
        <span className="tabular-nums">{code}</span>
        <span
          aria-hidden="true"
          className="ms-0.5 size-0 border-x-[4px] border-t-[5px] border-x-transparent border-t-gray-500"
        />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner align="start" sideOffset={5} className="z-50">
          <Combobox.Popup
            aria-label="Choose country"
            className="w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-[10px] border border-gray-200 bg-white p-1 shadow-lg"
          >
            <Combobox.Input
              aria-label="Search countries"
              placeholder="Search country or code"
              className="min-h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none focus:border-gray-400"
            />
            <Combobox.Empty className="px-3 py-2 text-sm text-gray-600">
              No countries found.
            </Combobox.Empty>
            <Combobox.List className="max-h-64 overflow-y-auto py-1">
              {(country: (typeof countries)[number]) => (
                <Combobox.Item
                  key={country.value}
                  value={country}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-gray-900 outline-none data-highlighted:bg-gray-100"
                >
                  <span aria-hidden="true" className="text-base leading-none">
                    {flag(country.value)}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{country.label}</span>
                  <span className="shrink-0 tabular-nums text-gray-600">{country.callingCode}</span>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

function defaultCountry(): Country {
  let region: string | undefined
  try {
    region = new Intl.Locale(navigator.language).region?.toUpperCase()
  } catch {
    // Browser language can be an invalid or incomplete locale.
  }
  return region && isSupportedCountry(region) ? region : "GB"
}

function countryFromInternational(value: string): Country | undefined {
  if (!value.startsWith("+")) return undefined
  const formatter = new AsYouType()
  formatter.input(value)
  const detected = formatter.getCountry()
  return detected && isSupportedCountry(detected) ? detected : undefined
}

export function PhoneNumberInput({
  id,
  value,
  onChange,
  onBlur,
  disabled,
  invalid,
  inputRef: formRef,
}: Readonly<PhoneNumberInputProps>) {
  const parsed = parseInternationalPhone(value)
  const [country, setCountry] = useState<Country>(() => {
    const storedCountry = parsed
      ? parsePhoneNumber(parsed)?.country
      : countryFromInternational(value)
    return storedCountry ?? defaultCountry()
  })
  const [inputRevision, setInputRevision] = useState(0)
  const [internationalEntry, setInternationalEntry] = useState(false)
  const [lastValue, setLastValue] = useState(value)
  const [lastEmittedValue, setLastEmittedValue] = useState<string | undefined>(undefined)
  const inputRef = useRef<HTMLInputElement>(null)
  const setInputRef = (node: HTMLInputElement | null) => {
    inputRef.current = node
    formRef?.(node)
  }
  const emitChange = (nextValue: string) => {
    setLastEmittedValue(nextValue)
    onChange(nextValue)
  }
  if (value !== lastValue) {
    setLastValue(value)
    if (value !== lastEmittedValue) {
      const detected = countryFromInternational(value)
      if (detected) setCountry(detected)
    }
  }
  const internationalDigits = /^\+\d*$/.test(value.trim())
  const legacy = Boolean(value.trim()) && !parsed && !internationalDigits
  const selectedCountry =
    value === lastEmittedValue ? country : (countryFromInternational(value) ?? country)

  if (legacy) {
    return (
      <div>
        <div className="flex min-h-[42px] items-center gap-2 rounded-[10px] border border-gray-300 bg-white px-2">
          <input
            id={id}
            type="tel"
            value={value}
            onChange={(event) => emitChange(event.target.value)}
            onBlur={onBlur}
            ref={setInputRef}
            disabled={disabled}
            aria-invalid={invalid || undefined}
            className="min-w-0 flex-1 bg-transparent px-1 text-base text-gray-900 outline-none"
          />
          <button
            type="button"
            className="shrink-0 rounded px-2 py-1 text-sm font-medium text-gray-700 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-600"
            onClick={() => emitChange("")}
            disabled={disabled}
          >
            Replace
          </button>
        </div>
        <p className="mt-1 text-xs text-gray-600">
          Saved number. Add a country code to use standard formatting.
        </p>
      </div>
    )
  }

  return (
    <div
      className={cn(
        "flex min-h-[42px] w-full items-center overflow-hidden rounded-[10px] border border-gray-300 bg-white hover:border-gray-400 focus-within:border-gray-600 focus-within:ring-1 focus-within:ring-gray-600",
        invalid && "border-red-500",
      )}
    >
      <CountryCodeSelect
        value={selectedCountry}
        onChange={(nextCountry) => {
          const currentNumber = internationalEntry ? parsePhoneNumber(value) : undefined
          const digits = currentNumber?.nationalNumber ?? inputRef.current?.value.replace(/\D/g, "")
          setCountry(nextCountry)
          setInternationalEntry(false)
          emitChange(digits ? `+${getCountryCallingCode(nextCountry)}${digits}` : "")
        }}
        disabled={disabled}
      />
      <PhoneInput
        key={inputRevision}
        ref={setInputRef}
        id={id}
        type="tel"
        autoComplete="tel"
        placeholder="Phone number"
        country={internationalEntry ? undefined : selectedCountry}
        international={internationalEntry ? undefined : true}
        className="h-[42px] min-w-0 flex-1 bg-transparent px-3 py-2 text-base leading-normal text-gray-900 outline-none placeholder:text-gray-500"
        value={parsed ?? (internationalDigits ? value : undefined)}
        onChange={(number) => {
          emitChange(number ?? "")
          if (internationalEntry && number) {
            const detected = countryFromInternational(number)
            if (detected) setCountry(detected)
          }
        }}
        onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
          const input = inputRef.current
          const replacingAll =
            input?.selectionStart === 0 && input.selectionEnd === input.value.length
          if (event.key === "+" && (!input?.value || replacingAll)) {
            event.preventDefault()
            setInternationalEntry(true)
            emitChange("")
          }
        }}
        onPaste={(event: ClipboardEvent<HTMLInputElement>) => {
          const pasted = event.clipboardData.getData("text").trim()
          const inferred = pasted.startsWith("+")
            ? undefined
            : inferPastedInternationalPhone(pasted, selectedCountry)
          if (!pasted.startsWith("+") && !inferred) return
          event.preventDefault()
          const number = inferred ?? parseInternationalPhone(pasted)
          const detected = countryFromInternational(number ?? pasted)
          if (detected) setCountry(detected)
          setInternationalEntry(!number || !detected)
          emitChange(number ?? pasted.replace(/[^+\d]/g, ""))
        }}
        onBlur={() => {
          if (internationalEntry && countryFromInternational(value)) {
            setInternationalEntry(false)
          }
          setInputRevision((revision) => revision + 1)
          onBlur?.()
        }}
        disabled={disabled}
        aria-invalid={invalid || undefined}
      />
    </div>
  )
}
