import { expect, test } from "@playwright/test"
import { E2E_BACKEND_URL } from "./support/paths"
import { seedMount, seedPlaylist, seedTracks, startAutoDJ, stopAutoDJ } from "./support/seed"

test("standalone player renders the current track and plays with CSP enforced", async ({ page, request }) => {
  const { slug } = await seedMount(request, "player-csp")
  const title = "Kast CSP Test Track"
  const [track] = await seedTracks(request, { folder: slug, titles: [title] })
  const playlist = await seedPlaylist(request, { mode: "sequential", trackPaths: [track.path] })
  await startAutoDJ(request, slug, playlist.id)
  try {
    const hls = `${E2E_BACKEND_URL}/hls/${slug}/`
    // Avoid opening the player before ffmpeg has published a playlist.
    await expect.poll(async () => (await request.get(`${hls}index.m3u8`)).status(), { timeout: 20_000 }).toBe(200)

    const violations: string[] = []
    await page.exposeFunction("reportCSPViolation", (directive: string) => { violations.push(directive) })
    await page.addInitScript(() => {
      const report = (window as Window & { reportCSPViolation?: (value: string) => void }).reportCSPViolation
      document.addEventListener("securitypolicyviolation", event => {
        report?.(`${event.violatedDirective}: ${event.blockedURI}`)
      })
    })
    let segmentFetched = false
    page.on("response", response => {
      if (response.ok() && response.url().startsWith(hls) && new URL(response.url()).pathname.endsWith(".ts")) {
        segmentFetched = true
      }
    })

    const response = await page.goto(`${E2E_BACKEND_URL}/player/${slug}`)
    expect(response?.headers()["content-security-policy"]).toContain("script-src 'self'")
    await expect(page.getByRole("heading", { name: title })).toBeVisible()
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(14, 13, 11)")
    await page.getByRole("button", { name: "Play", exact: true }).last().click()

    const audio = page.locator("audio")
    await expect.poll(() => audio.evaluate(element => {
      const { currentTime, error, muted, paused, volume } = element as HTMLAudioElement
      return currentTime > 0.5 && !paused && !error && !muted && volume > 0
    }), { timeout: 15_000 }).toBe(true)
    expect(segmentFetched).toBe(true)
    expect(violations).toEqual([])
  } finally {
    await stopAutoDJ(request, slug)
  }
})
