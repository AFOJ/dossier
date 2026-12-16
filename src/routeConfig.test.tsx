import { render, waitFor } from "@testing-library/react"
import { createMemoryRouter, matchRoutes, RouterProvider } from "react-router-dom"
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
    const alias = matchRoutes(createAppRoutes(), url.pathname)?.at(-1)?.route
    expect(alias?.element).toBeTruthy()

    const router = createMemoryRouter(
      [
        { path: alias?.path, element: alias?.element },
        { path: "/app/*", element: <div>App</div> },
      ],
      { initialEntries: [oldPath] },
    )
    render(<RouterProvider router={router} />)

    const expected = new URL(newPath, "http://localhost")
    await waitFor(() => expect(router.state.location.pathname).toBe(expected.pathname))
    expect(router.state.location.search).toBe(expected.search)
    expect(router.state.location.hash).toBe(expected.hash)
    router.dispose()
  })

  it("keeps the landing page outside the app", () => {
    const matches = matchRoutes(createAppRoutes(), "/")
    expect(matches?.at(-1)?.route.index).toBe(true)
  })
})
