// Amounts are validated integer cents. Multiply first so 29/100 does not floor to 28%.
export const progressPercent = (value, total) => (total > 0 ? Math.floor((value * 100) / total) : 0)

// Keep both endpoints and leave a gap even for unevenly spaced dates (30-day view).
export function dateTicks(count, width, labelWidth) {
  const last = count - 1
  const step = Math.max(1, Math.ceil(((labelWidth + 5) * last) / Math.max(1, width)))
  const intervals = Math.max(1, Math.min(count === 7 ? 6 : 5, Math.floor(last / step)))
  return Array.from({ length: intervals + 1 }, (_, i) => Math.round((i * last) / intervals))
}
