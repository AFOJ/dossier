import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { MonthInput } from "./MonthInput"
import { DateFormatContext } from "./DateFormatContext"

describe("MonthInput", () => {
  it("shows saved month and year values in the picker", () => {
    render(<MonthInput id="date" label="Start date" value="January 2025" onChange={vi.fn()} />)
    expect(
      screen.getByRole("button", { name: "Change Start date: January 2025" }),
    ).toBeInTheDocument()
  })

  it("shows a saved year in year-only display", () => {
    render(<MonthInput id="date" label="End date" value="2019" yearOnly onChange={vi.fn()} />)
    expect(screen.getByRole("button", { name: "Change End date: 2019" })).toBeInTheDocument()
  })

  it("lets an unrecognised saved date be cleared", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const { rerender } = render(
      <MonthInput id="date" label="Start date" value="Summer 2024" onChange={onChange} />,
    )

    expect(screen.getByText(/Saved date: Summer 2024/)).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Clear date" }))
    expect(onChange).toHaveBeenCalledWith("")
    expect(screen.getByText(/Saved date: Summer 2024/)).toBeInTheDocument()

    rerender(<MonthInput id="date" label="Start date" value="" onChange={onChange} />)
    expect(screen.queryByText(/Saved date: Summer 2024/)).not.toBeInTheDocument()
  })

  it("chooses a month from the calendar", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<MonthInput id="date" label="Start date" value="January 2025" onChange={onChange} />)
    await user.click(screen.getByRole("button", { name: "Change Start date: January 2025" }))
    await user.click(screen.getByRole("option", { name: "Feb" }))
    expect(onChange).toHaveBeenCalledWith("2025-02")
  })

  it("lets a saved year gain a month when the section format changes", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <DateFormatContext.Provider value="long">
        <MonthInput id="date" label="End date" value="2021" onChange={onChange} />
      </DateFormatContext.Provider>,
    )
    expect(
      screen.getByRole("button", { name: "Change End date: January 2021" }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Change End date: January 2021" }))
    await user.click(screen.getByRole("option", { name: "Feb" }))
    expect(onChange).toHaveBeenCalledWith("2021-02")
  })

  it("updates a populated field when the section format changes", () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <DateFormatContext.Provider value="year">
        <MonthInput id="date" label="End date" value="2021-02" onChange={onChange} />
      </DateFormatContext.Provider>,
    )
    expect(screen.getByRole("button", { name: "Change End date: 2021" })).toBeInTheDocument()

    rerender(
      <DateFormatContext.Provider value="long">
        <MonthInput id="date" label="End date" value="2021-02" onChange={onChange} />
      </DateFormatContext.Provider>,
    )
    expect(
      screen.getByRole("button", { name: "Change End date: February 2021" }),
    ).toBeInTheDocument()
  })

  it("keeps the saved month when choosing a year for year-only display", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <DateFormatContext.Provider value="year">
        <MonthInput id="date" label="End date" value="2021-02" onChange={onChange} />
      </DateFormatContext.Provider>,
    )
    await user.click(screen.getByRole("button", { name: "Change End date: 2021" }))
    await user.click(screen.getByRole("option", { name: "2022" }))
    expect(onChange).toHaveBeenCalledWith("2022-02")
  })

  it("stores January when a year is first chosen, allowing a later format change", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const { rerender } = render(
      <DateFormatContext.Provider value="year">
        <MonthInput id="date" label="End date" value="" onChange={onChange} />
      </DateFormatContext.Provider>,
    )
    await user.click(screen.getByRole("button", { name: "Choose End date" }))
    await user.click(screen.getByRole("option", { name: "2021" }))
    expect(onChange).toHaveBeenCalledWith("2021-01")

    rerender(
      <DateFormatContext.Provider value="long">
        <MonthInput id="date" label="End date" value="2021-01" onChange={onChange} />
      </DateFormatContext.Provider>,
    )
    expect(
      screen.getByRole("button", { name: "Change End date: January 2021" }),
    ).toBeInTheDocument()
  })

  it("preserves a four-digit year below 100", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<MonthInput id="date" label="Start date" value="0005-02" onChange={onChange} />)

    await user.click(screen.getByRole("button", { name: "Change Start date: February 0005" }))
    await user.click(screen.getByRole("option", { name: "Mar" }))

    expect(onChange).toHaveBeenCalledWith("0005-03")
  })

  it("reveals the month when correcting an end date order error", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <DateFormatContext.Provider value="year">
        <MonthInput
          id="date"
          label="End date"
          value="2022-02"
          error="End date cannot be before start date"
          onChange={onChange}
        />
      </DateFormatContext.Provider>,
    )

    const trigger = screen.getByRole("button", { name: "Change End date: Feb 2022" })
    expect(trigger).toHaveAttribute("aria-invalid", "true")
    await user.click(trigger)
    await user.click(screen.getByRole("option", { name: "Mar" }))
    expect(onChange).toHaveBeenCalledWith("2022-03")
  })
})
