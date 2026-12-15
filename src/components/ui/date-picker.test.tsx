import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import {
  DatePickerInput,
  DatePickerPresets,
  DateRangePicker,
  DateRangePickerInput,
  createCalendarDate,
} from "./date-picker"

describe("date picker constraints", () => {
  it("includes a saved year outside the default window", async () => {
    const user = userEvent.setup()
    render(
      <DatePickerInput label="Start date" value={createCalendarDate(1900, 0)} granularity="year" />,
    )

    await user.click(screen.getByRole("button", { name: /Change Start date/ }))
    expect(screen.getByRole("option", { name: "1900" })).toBeEnabled()
  })

  it("selects a date within a partially available month", async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(
      <DatePickerInput
        label="Start date"
        granularity="month"
        defaultMonth={createCalendarDate(2025, 0)}
        minDate={createCalendarDate(2025, 0, 15)}
        maxDate={createCalendarDate(2025, 0, 31)}
        onValueChange={onValueChange}
      />,
    )

    await user.click(screen.getByRole("button", { name: "Choose Start date" }))
    await user.click(screen.getByRole("option", { name: "Jan" }))
    expect(onValueChange.mock.calls[0][0]).toEqual(createCalendarDate(2025, 0, 15))
  })

  it("does not emit a year selection before its minimum date", async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(
      <DatePickerInput
        label="Start date"
        granularity="year"
        defaultMonth={createCalendarDate(2025, 5)}
        minDate={createCalendarDate(2025, 8, 15)}
        maxDate={createCalendarDate(2025, 11, 31)}
        onValueChange={onValueChange}
      />,
    )

    await user.click(screen.getByRole("button", { name: "Choose Start date" }))
    await user.click(screen.getByRole("option", { name: "2025" }))
    expect(onValueChange.mock.calls[0][0]).toEqual(createCalendarDate(2025, 8, 15))
  })

  it("can navigate to a year with an available month even when the current month is outside it", async () => {
    const user = userEvent.setup()
    render(
      <DatePickerInput
        label="Start date"
        value={createCalendarDate(2026, 0)}
        granularity="month"
        minDate={createCalendarDate(2025, 11)}
        maxDate={createCalendarDate(2026, 11)}
      />,
    )

    await user.click(screen.getByRole("button", { name: /Change Start date/ }))
    await user.click(screen.getByRole("button", { name: "Previous year" }))
    expect(screen.getByRole("option", { name: "Dec" })).toBeEnabled()
  })

  it("keeps unavailable presets disabled", async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(
      <DatePickerPresets
        minDate={createCalendarDate(2025, 0, 10)}
        presets={[
          {
            label: "First week",
            getValue: () => ({
              from: createCalendarDate(2025, 0, 1),
              to: createCalendarDate(2025, 0, 7),
            }),
          },
        ]}
        onValueChange={onValueChange}
      />,
    )

    const preset = screen.getByRole("button", { name: "First week" })
    expect(preset).toBeDisabled()
    await user.click(preset)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it("publishes a completed preset once and closes the range picker", async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(
      <DateRangePickerInput
        label="Period"
        showPresets
        showFooter={false}
        closeOnSelect
        presets={[
          {
            label: "First week",
            getValue: () => ({
              from: createCalendarDate(2025, 0, 1),
              to: createCalendarDate(2025, 0, 7),
            }),
          },
        ]}
        onValueChange={onValueChange}
      />,
    )

    const trigger = screen.getByRole("button", { name: /Period/ })
    await user.click(trigger)
    await user.click(screen.getByRole("button", { name: "First week" }))

    expect(onValueChange).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"))
  })

  it("allows clearing a partial range but not applying it", () => {
    render(<DateRangePicker value={{ to: createCalendarDate(2025, 0, 7) }} showFooter />)

    expect(screen.getByRole("button", { name: "Clear date range" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Apply date range" })).toBeDisabled()
  })
})
