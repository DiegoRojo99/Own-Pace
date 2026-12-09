"use client"

import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"

type CardState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; url: string; file: File }

export function ShareRunCard({ runId, fileName }: { runId: string; fileName: string }) {
  const [state, setState] = useState<CardState>({ status: "idle" })
  const [shareError, setShareError] = useState("")

  const url = state.status === "ready" ? state.url : null
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url)
  }, [url])

  async function generate() {
    setState({ status: "loading" })
    setShareError("")
    try {
      const response = await fetch(`/api/runs/${runId}/share-image`)
      if (!response.ok) throw new Error()
      const blob = await response.blob()
      const file = new File([blob], fileName, { type: "image/png" })
      setState({ status: "ready", url: URL.createObjectURL(blob), file })
    } catch {
      setState({ status: "error", message: "The share card could not be created. Try again." })
    }
  }

  async function share(file: File) {
    setShareError("")
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] })
        return
      }
    } catch (error) {
      // The user closed the share sheet; nothing went wrong.
      if (error instanceof DOMException && error.name === "AbortError") return
      setShareError("Sharing failed. You can download the card instead.")
      return
    }
    setShareError("Sharing is not available in this browser. Download the card instead.")
  }

  return (
    <div className="space-y-3">
      {state.status === "ready" ? (
        <>
          {/* The preview is a blob URL created from the generated card. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={state.url} alt="Share card preview with the route and run stats" className="w-full max-w-md rounded-xl border border-border" />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={() => share(state.file)}>Share…</Button>
            <Button asChild size="sm" variant="outline">
              <a href={state.url} download={fileName}>Download PNG</a>
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={generate}>Regenerate</Button>
          </div>
          {shareError && <p role="status" className="text-sm text-destructive">{shareError}</p>}
        </>
      ) : (
        <>
          <Button type="button" size="sm" variant="outline" disabled={state.status === "loading"} onClick={generate}>
            {state.status === "loading" ? "Creating card…" : "Create share card"}
          </Button>
          {state.status === "error" && <p role="status" className="text-sm text-destructive">{state.message}</p>}
        </>
      )}
    </div>
  )
}
