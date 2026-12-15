import { createContext, useContext } from "react"
import type { ResumeDateFormat } from "@/lib/documentDates"

export const DateFormatContext = createContext<ResumeDateFormat>("long")

export function useSectionDateFormat() {
  return useContext(DateFormatContext)
}
