export const SLOT_MINUTES = 30;
const OPENS_AT = 10 * 60;
const CLOSES_AT = 21 * 60;
const DAYS_AHEAD = 7;

export interface Slot {
  startsAt: string;
  time: string;
  available: boolean;
}

export interface SlotDay {
  date: string;
  slots: Slot[];
}

/** Calendar date (YYYY-MM-DD) and 24h time (HH:mm) of an instant in a zone. */
export function toLocal(instant: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
      .formatToParts(instant)
      .map((part) => [part.type, part.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

/** The instant at which a zone's clocks show `minutes` past midnight on `date`. */
export function fromLocal(date: string, minutes: number, timeZone: string) {
  const wanted = Date.parse(`${date}T00:00:00Z`) + minutes * 60_000;
  let instant = wanted;
  // The second pass corrects the offset when the first crossed a DST change.
  for (let pass = 0; pass < 2; pass++) {
    const shown = toLocal(new Date(instant), timeZone);
    instant += wanted - Date.parse(`${shown.date}T${shown.time}:00Z`);
  }
  return new Date(instant);
}

/** Bookable slots for the next seven clinic days; past ones are left out. */
export function buildSlots(
  now: Date,
  timeZone: string,
  taken: ReadonlySet<number> = new Set(),
): SlotDay[] {
  const today = Date.parse(`${toLocal(now, timeZone).date}T00:00:00Z`);

  return Array.from({ length: DAYS_AHEAD }, (_, day) => {
    const date = new Date(today + day * 86_400_000).toISOString().slice(0, 10);
    const slots: Slot[] = [];
    for (let at = OPENS_AT; at < CLOSES_AT; at += SLOT_MINUTES) {
      const startsAt = fromLocal(date, at, timeZone);
      if (startsAt <= now) continue;
      slots.push({
        startsAt: startsAt.toISOString(),
        time: toLocal(startsAt, timeZone).time,
        available: !taken.has(startsAt.getTime()),
      });
    }
    return { date, slots };
  });
}
