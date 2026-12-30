const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
});

export function formatWeddingDate(date: string) {
  return dateFormat.format(new Date(date + "T00:00:00Z"));
}

function calendar(timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone, day: "2-digit", month: "2-digit", year: "numeric",
  });
}

// Locate the first instant of the next local date. Midnight can move or be
// skipped entirely when the UTC offset changes, so adding 24 hours is unsafe.
export function nextWeddingMidnight(timeZone: string, now: number) {
  const formatter = calendar(timeZone);
  const today = formatter.format(now);
  let low = now;
  let high = now + 36 * 60 * 60 * 1000;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (formatter.format(middle) === today) low = middle;
    else high = middle;
  }
  return high;
}

// Compare calendar dates, so a 23- or 25-hour day still counts as one day.
export function countdown(date: string, timeZone: string, now: number) {
  const today = calendar(timeZone).format(now).split("/").reverse().join("-");
  const days = (Date.parse(date) - Date.parse(today)) / 86_400_000;
  if (days === 0) return "Wedding day!";
  const unit = Math.abs(days) === 1 ? "Day" : "Days";
  return Math.abs(days) + " " + unit + (days > 0 ? " to Go" : " Ago");
}
