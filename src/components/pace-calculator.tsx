"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { formatDistance, formatDuration, formatPace } from "@/lib/format"
import { calculatePaceSplits, type PaceSplit } from "@/lib/pace-calculator"

type Split = PaceSplit & { id: number }

const inputClassName = "mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary"
const newSplit = (id: number): Split => ({ id, unit: "km", amount: "", pace: "" })

export function PaceCalculator() {
  const [splits, setSplits] = useState<Split[]>([newSplit(0)])
  const [nextId, setNextId] = useState(1)
  const total = calculatePaceSplits(splits)

  function updateSplit(id: number, update: Partial<PaceSplit>) {
    setSplits((current) => current.map((split) => split.id === id ? { ...split, ...update } : split))
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>Splits</CardTitle>
          <CardDescription>Enter a distance in kilometres or a duration in minutes, and a pace for each split.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {splits.map((split, index) => (
            <fieldset key={split.id} className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
              <legend className="px-1 text-sm font-semibold">Split {index + 1}</legend>
              <div className="flex justify-end">
                <Button type="button" variant="ghost" size="sm" disabled={splits.length === 1} aria-label={`Remove split ${index + 1}`} onClick={() => setSplits((current) => current.filter((item) => item.id !== split.id))}>
                  Remove
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="text-sm font-medium">
                  Split type
                  <select className={inputClassName} value={split.unit} onChange={(event) => updateSplit(split.id, { unit: event.target.value === "minutes" ? "minutes" : "km" })}>
                    <option value="km">Distance (km)</option>
                    <option value="minutes">Time (minutes)</option>
                  </select>
                </label>
                <label className="text-sm font-medium">
                  {split.unit === "km" ? "Distance (km)" : "Time (minutes)"}
                  <input className={inputClassName} type="number" min="0" step="any" inputMode="decimal" value={split.amount} onChange={(event) => updateSplit(split.id, { amount: event.target.value })} placeholder={split.unit === "km" ? "e.g. 5" : "e.g. 30"} />
                </label>
                <label className="text-sm font-medium">
                  Pace (min:sec /km)
                  <input className={inputClassName} type="text" inputMode="text" value={split.pace} onChange={(event) => updateSplit(split.id, { pace: event.target.value })} placeholder="e.g. 5:30" />
                </label>
              </div>
            </fieldset>
          ))}
          <Button type="button" variant="outline" onClick={() => { setSplits((current) => [...current, newSplit(nextId)]); setNextId((current) => current + 1) }}>
            Add split
          </Button>
        </CardContent>
      </Card>
      <Card aria-label="Total">
        <CardHeader>
          <CardTitle>Total</CardTitle>
          <CardDescription>Combined time divided by distance gives the average pace.</CardDescription>
        </CardHeader>
        <CardContent aria-live="polite">
          {total ? (
            <dl className="space-y-3">
              <div className="flex justify-between gap-4"><dt>Distance</dt><dd className="font-semibold">{formatDistance(total.meters)}</dd></div>
              <div className="flex justify-between gap-4"><dt>Time</dt><dd className="font-semibold">{formatDuration(total.seconds)}</dd></div>
              <div className="flex justify-between gap-4"><dt>Average pace</dt><dd className="font-semibold">{formatPace(total.meters, total.seconds)}</dd></div>
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">Enter a positive amount and a valid pace (min:sec, with seconds from 00 to 59) for every split to see the total.</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
