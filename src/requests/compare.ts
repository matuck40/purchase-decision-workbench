import type { PurchaseRequest } from "./model";
import { assess, breakEvenMonths, formatUsd, HORIZON_MONTHS, isValidCost, requestGaps } from "./policy";

/** Plain sentences describing the trade-off. Facts and arithmetic only, no score. */
export function compareOptions(r: PurchaseRequest, today: string): string[] {
  const lines: string[] = [];
  const known = r.options.flatMap((option) => {
    const a = assess(r, option, today);
    return a.cost === null ? [] : [{ option, cost: a.cost, unmet: a.unmet, clear: !a.gaps.length && !a.unmet.length }];
  });
  known.sort((a, b) => a.cost - b.cost);

  if (requestGaps(r).length) {
    lines.push("The request is missing information, so no option can be justified yet. Costs are shown for reference only.");
  } else {
    const best = known.find((k) => k.clear);
    if (!best) lines.push("No option is confirmed to meet every stated requirement.");
    else {
      lines.push(`${best.option.supplier} is the lowest-cost option that meets every stated requirement.`);
      for (const k of known) {
        const gap = Math.round((k.cost - best.cost) * 100) / 100;
        if (gap < 0) {
          const why = k.unmet.length ? k.unmet.join(", ").toLowerCase() : "some of its details are unknown";
          lines.push(`${k.option.supplier} costs ${formatUsd(-gap)} less, but: ${why}.`);
        } else if (gap === 0 && k.clear && k !== best) {
          lines.push(`${k.option.supplier} costs the same and also meets every requirement. Compare delivery and terms.`);
        } else if (gap > 0 && k.clear) {
          lines.push(`${k.option.supplier} costs ${formatUsd(gap)} more and also meets every requirement. Check whether its delivery or terms are worth that.`);
        }
      }
    }
  }

  const monthly = r.options.find((o) => o.billing === "monthly");
  const annual = r.options.find((o) => o.billing === "annual");
  if (monthly && annual && isValidCost(monthly.price) && isValidCost(annual.price)) {
    const months = breakEvenMonths(monthly.price, annual.price);
    lines.push(
      months === null
        ? `${monthly.supplier} costs less than ${annual.supplier} for any use up to ${HORIZON_MONTHS} months.`
        : months === 1
          ? `${annual.supplier} costs no more than ${monthly.supplier}, even for one month.`
          : `If the tool is needed for less than ${months} months, ${monthly.supplier} costs less than ${annual.supplier}. How long it will be needed is not known.`,
    );
  }
  return lines;
}
