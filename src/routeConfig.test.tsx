import { matchRoutes } from "react-router-dom"
import { describe, expect, it } from "vitest"
import { createAppRoutes } from "@/routeConfig"

describe("legacy app URLs", () => {
  it.each([
    ["/setup", "/app/setup"],
    ["/resumes", "/app/resumes"],
    ["/resumes/resume-1/edit?tab=details#dates", "/app/resumes/resume-1/edit?tab=details#dates"],
    ["/cover-letters/letter-1/edit", "/app/cover-letters/letter-1/edit"],
    ["/profile", "/app/profile"],
    ["/tags", "/app/tags"],
    ["/settings", "/app/settings"],
  ])("redirects %s to %s", async (oldPath, newPath) => {
    const url = new URL(oldPath, "http://localhost")
    const match = matchRoutes(createAppRoutes(), url.pathname)?.at(-1)
    const loader = match?.route.loader

    expect(typeof loader).toBe("function")
    if (typeof loader !== "function") throw new Error(`Missing redirect for ${oldPath}`)
    const response = await loader({
      request: new Request(url),
      params: match?.params ?? {},
    } as never)

    expect(response).toBeInstanceOf(Response)
    expect((response as Response).headers.get("Location")).toBe(newPath)
  })

  it("keeps the landing page outside the app", () => {
    const matches = matchRoutes(createAppRoutes(), "/")
    expect(matches?.at(-1)?.route.index).toBe(true)
  })
})
