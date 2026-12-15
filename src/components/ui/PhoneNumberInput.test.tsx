import { useState } from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { PhoneNumberInput } from "./PhoneNumberInput"
import { isAcceptablePhoneNumber, phoneNumberError } from "@/lib/phoneNumber"

function EditablePhone() {
  const [value, setValue] = useState("")
  return (
    <>
      <PhoneNumberInput id="phone" value={value} onChange={setValue} />
      <output data-testid="stored">{value}</output>
    </>
  )
}

async function chooseCountry(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByRole("combobox", { name: "Country calling code" }))
  await user.type(await screen.findByRole("combobox", { name: "Search countries" }), name)
  await user.click(screen.getByRole("option", { name: new RegExp(name) }))
}

describe("PhoneNumberInput", () => {
  it("stores a country-coded number while spacing the local entry", async () => {
    const user = userEvent.setup()
    render(<EditablePhone />)

    await chooseCountry(user, "United Kingdom")
    await user.type(screen.getByRole("textbox"), "07700900123")

    expect(screen.getByRole("textbox")).toHaveValue("07700 900123")
    expect(screen.getByTestId("stored")).toHaveTextContent("+447700900123")
    await user.tab()
    expect(screen.getByRole("textbox")).toHaveValue("7700 900123")
  })

  it("uses the selected country code for a different national format", async () => {
    const user = userEvent.setup()
    render(<EditablePhone />)

    await chooseCountry(user, "United States")
    await user.type(screen.getByRole("textbox"), "2133734253")

    expect(screen.getByRole("combobox", { name: "Country calling code" })).toHaveTextContent("+1")
    expect(screen.getByTestId("stored")).toHaveTextContent("+12133734253")
  })

  it("does not keep extra punctuation in a US number", async () => {
    const user = userEvent.setup()
    render(<EditablePhone />)

    await chooseCountry(user, "United States")
    await user.type(screen.getByRole("textbox"), "((434) 343-4343)")
    await user.tab()

    expect(screen.getByRole("textbox")).toHaveValue("434 343 4343")
    expect(screen.getByTestId("stored")).toHaveTextContent("+14343434343")
  })

  it("finds a country by its calling code", async () => {
    const user = userEvent.setup()
    render(<EditablePhone />)

    await user.click(screen.getByRole("combobox", { name: "Country calling code" }))
    await user.type(screen.getByRole("combobox", { name: "Search countries" }), "260")
    await user.click(screen.getByRole("option", { name: /Zambia/ }))

    expect(screen.getByRole("combobox", { name: "Country calling code" })).toHaveTextContent("+260")
  })

  it("detects the country when an international number is pasted", async () => {
    const user = userEvent.setup()
    render(<EditablePhone />)

    await user.click(screen.getByRole("textbox"))
    await user.paste("+2347040248050")

    expect(screen.getByRole("combobox", { name: "Country calling code" })).toHaveTextContent("+234")
    expect(screen.getByRole("textbox")).toHaveValue("704 024 8050")
    expect(screen.getByTestId("stored")).toHaveTextContent("+2347040248050")
    expect(screen.getByRole("textbox")).toHaveFocus()
  })

  it("keeps an explicitly chosen country with a shared calling code", async () => {
    const user = userEvent.setup()
    render(<EditablePhone />)

    await chooseCountry(user, "Canada")
    await user.type(screen.getByRole("textbox"), "4165550123")

    expect(screen.getByRole("combobox", { name: "Country calling code" })).toHaveTextContent("🇨🇦")
  })

  it("remembers a country loaded after mount when the number is cleared", async () => {
    const onChange = vi.fn()
    const { rerender } = render(<PhoneNumberInput id="phone" value="" onChange={onChange} />)

    rerender(<PhoneNumberInput id="phone" value="+2347040248050" onChange={onChange} />)
    expect(screen.getByRole("combobox", { name: "Country calling code" })).toHaveTextContent("+234")

    rerender(<PhoneNumberInput id="phone" value="" onChange={onChange} />)
    expect(screen.getByRole("combobox", { name: "Country calling code" })).toHaveTextContent("+234")
  })

  it("detects a calling code pasted without a plus sign", async () => {
    const user = userEvent.setup()
    render(<EditablePhone />)

    await user.click(screen.getByRole("textbox"))
    await user.paste("2347040248050")

    expect(screen.getByRole("combobox", { name: "Country calling code" })).toHaveTextContent("+234")
    expect(screen.getByRole("textbox")).toHaveValue("704 024 8050")
    expect(screen.getByTestId("stored")).toHaveTextContent("+2347040248050")
  })

  it("switches from Nigeria to Ghana even when the pasted Ghana number is too long", async () => {
    const user = userEvent.setup()
    render(<EditablePhone />)

    await chooseCountry(user, "Nigeria")
    await user.click(screen.getByRole("textbox"))
    await user.paste("2334704024805")

    expect(screen.getByRole("combobox", { name: "Country calling code" })).toHaveTextContent("+233")
    expect(screen.getByTestId("stored")).toHaveTextContent("+2334704024805")
    expect(phoneNumberError(screen.getByTestId("stored").textContent ?? "")).toBe(
      "This number has too many digits for Ghana.",
    )
  })

  it("does not silently remove a calling code typed into the local field", async () => {
    const user = userEvent.setup()
    render(<EditablePhone />)

    await chooseCountry(user, "Nigeria")
    await user.type(screen.getByRole("textbox"), "2347040248050")

    const stored = screen.getByTestId("stored").textContent ?? ""
    expect(stored).toBe("+2342347040248050")
    expect(phoneNumberError(stored)).toBe(
      "The calling code is already selected. Remove it from the number.",
    )
  })

  it("updates the picker when a saved international number loads", () => {
    const onChange = vi.fn()
    const { rerender } = render(<PhoneNumberInput id="phone" value="" onChange={onChange} />)

    rerender(<PhoneNumberInput id="phone" value="+2347040248050" onChange={onChange} />)

    expect(screen.getByRole("combobox", { name: "Country calling code" })).toHaveTextContent("+234")
    expect(screen.getByRole("textbox")).toHaveValue("704 024 8050")
  })

  it("detects the country while an international number is typed", async () => {
    const user = userEvent.setup()
    render(<EditablePhone />)

    await user.type(screen.getByRole("textbox"), "+2347040248050")
    await user.tab()

    expect(screen.getByRole("combobox", { name: "Country calling code" })).toHaveTextContent("+234")
    expect(screen.getByRole("textbox")).toHaveValue("704 024 8050")
    expect(screen.getByTestId("stored")).toHaveTextContent("+2347040248050")
  })

  it("replaces a selected local number with an international number", async () => {
    const user = userEvent.setup()
    render(<EditablePhone />)

    await user.type(screen.getByRole("textbox"), "07700900123")
    await user.keyboard("{Control>}a{/Control}")
    await user.keyboard("+2347040248050")
    await user.tab()

    expect(screen.getByRole("combobox", { name: "Country calling code" })).toHaveTextContent("+234")
    expect(screen.getByTestId("stored")).toHaveTextContent("+2347040248050")
  })

  it("keeps the entered digits when the country changes", async () => {
    const user = userEvent.setup()
    render(<EditablePhone />)

    await chooseCountry(user, "United Kingdom")
    await user.type(screen.getByRole("textbox"), "07700900123")
    await user.tab()
    const enteredDigits = (screen.getByRole("textbox") as HTMLInputElement).value.replace(/\D/g, "")
    expect(isAcceptablePhoneNumber(screen.getByTestId("stored").textContent ?? "")).toBe(true)
    await chooseCountry(user, "Zambia")

    expect((screen.getByRole("textbox") as HTMLInputElement).value.replace(/\D/g, "")).toBe(
      enteredDigits,
    )
    expect(isAcceptablePhoneNumber(screen.getByTestId("stored").textContent ?? "")).toBe(false)
  })

  it("allows an unrecognised saved number to be edited or replaced", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const { rerender } = render(
      <PhoneNumberInput id="phone" value="555-0100" onChange={onChange} />,
    )

    expect(screen.getByRole("textbox")).toHaveValue("555-0100")
    expect(screen.getByText(/Saved number/)).toBeInTheDocument()
    await user.type(screen.getByRole("textbox"), "1")
    expect(onChange).toHaveBeenCalledWith("555-01001")
    await user.click(screen.getByRole("button", { name: "Replace" }))
    expect(onChange).toHaveBeenCalledWith("")

    rerender(<PhoneNumberInput id="phone" value="" onChange={onChange} />)
    expect(screen.queryByText(/Saved number/)).not.toBeInTheDocument()
    expect(screen.getByRole("combobox", { name: "Country calling code" })).toBeInTheDocument()
  })
})
