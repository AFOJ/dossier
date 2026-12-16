import { prefetchInitialPageData } from "@/loaders/prefetchInitialPageData"

const pageModules: Record<string, () => Promise<unknown>> = {
  "/app/resumes": () => import("@/pages/resumes/list"),
  "/app/resumes/create": () => import("@/pages/resumes/create"),
  "/app/cover-letters": () => import("@/pages/cover-letters/list"),
  "/app/cover-letters/create": () => import("@/pages/cover-letters/create"),
  "/app/profile": () => import("@/pages/profile/view"),
  "/app/tags": () => import("@/pages/tags"),
  "/app/settings": () => import("@/pages/settings"),
}

/** Warms the code and loader data for a likely sidebar destination. */
export function prefetchNavigation(to: string) {
  const url = new URL(to, window.location.origin)
  const loadPageModule = pageModules[url.pathname]
  if (!loadPageModule) {
    return
  }

  void loadPageModule()
  prefetchInitialPageData(url)
}
