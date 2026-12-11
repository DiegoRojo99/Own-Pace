import { PaceCalculator } from "@/components/pace-calculator"
import { PageHeading } from "@/components/page-heading"

export default function PaceCalculatorPage() {
  return (
    <div className="space-y-7">
      <PageHeading eyebrow="Training tools" title="Pace calculator" description="Combine splits at different paces to plan your run." />
      <PaceCalculator />
    </div>
  )
}
