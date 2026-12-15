import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { CoverLetterDateInput } from "./CoverLetterDateInput"

describe("CoverLetterDateInput", () => {
  it("shows a saved date in the picker", () => {
    render(<CoverLetterDateInput value="2025-01-15" onChange={vi.fn()} />)
    expect(screen.getByRole("button", { name: "Change Date: 15 Jan 2025" })).toBeInTheDocument()
  })

  it("stores the selected date in ISO format", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<CoverLetterDateInput value="2025-01-15" onChange={onChange} />)
    await user.click(screen.getByRole("button", { name: "Change Date: 15 Jan 2025" }))
    await user.click(screen.getByRole("button", { name: "Monday, January 20th, 2025" }))
    expect(onChange).toHaveBeenCalledWith("2025-01-20")
  })
})
