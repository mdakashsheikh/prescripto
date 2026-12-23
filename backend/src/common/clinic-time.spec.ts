import { buildSlots, fromLocal, toLocal } from './clinic-time.js';

const always = {
  opensAt: 600,
  closesAt: 1260,
  workDays: [0, 1, 2, 3, 4, 5, 6],
  daysOff: [],
};

describe('clinic time', () => {
  it('converts clinic time to an instant and back', () => {
    const instant = fromLocal('2026-12-24', 10 * 60 + 30, 'Asia/Dhaka');
    expect(instant.toISOString()).toBe('2026-12-24T04:30:00.000Z');
    expect(toLocal(instant, 'Asia/Dhaka')).toEqual({
      date: '2026-12-24',
      time: '10:30',
    });
  });

  it('follows daylight saving', () => {
    const at = (date: string) =>
      fromLocal(date, 600, 'America/New_York').toISOString();
    expect(at('2026-03-07')).toBe('2026-03-07T15:00:00.000Z');
    expect(at('2026-03-08')).toBe('2026-03-08T14:00:00.000Z');
  });

  it('offers seven days of half-hour slots from 10:00 to 20:30', () => {
    const days = buildSlots(
      new Date('2026-12-30T20:00:00Z'),
      'Asia/Dhaka',
      always,
    );
    // 20:00 UTC is already the 31st in Dhaka
    expect(days.map((day) => day.date)).toEqual([
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
      '2027-01-04',
      '2027-01-05',
      '2027-01-06',
    ]);
    expect(days[0].slots).toHaveLength(22);
    expect(days[0].slots[0].time).toBe('10:00');
    expect(days[0].slots.at(-1)?.time).toBe('20:30');
  });

  it("follows the doctor's hours, work days and days off", () => {
    // 2026-12-24 is a Thursday
    const now = fromLocal('2026-12-24', 0, 'Asia/Dhaka');
    const days = buildSlots(now, 'Asia/Dhaka', {
      opensAt: 9 * 60,
      closesAt: 10 * 60,
      workDays: [4, 6, 0],
      daysOff: [{ date: new Date('2026-12-26') }],
    });
    expect(days.map((day) => day.slots.map((slot) => slot.time))).toEqual([
      ['09:00', '09:30'],
      [],
      [],
      ['09:00', '09:30'],
      [],
      [],
      [],
    ]);
  });

  it('leaves out past slots and marks taken ones', () => {
    const now = fromLocal('2026-12-24', 20 * 60, 'Asia/Dhaka');
    const taken = fromLocal('2026-12-24', 20 * 60 + 30, 'Asia/Dhaka');
    const [today] = buildSlots(
      now,
      'Asia/Dhaka',
      always,
      new Set([taken.getTime()]),
    );
    expect(today.slots).toEqual([
      { startsAt: taken.toISOString(), time: '20:30', available: false },
    ]);
  });
});
