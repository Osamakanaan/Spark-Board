import { describe, expect, it } from 'vitest'
import { addDays, addMonths, daysBetween, dueState, earliestAllowedDay, isDay, nextRenewal } from './dates'

describe('dates', () => {
  it('validates calendar days', () => {
    expect(isDay('2026-12-02')).toBe(true)
    expect(isDay('2026-02-30')).toBe(false)
    expect(isDay('2026-2-3')).toBe(false)
    expect(isDay(20261202)).toBe(false)
  })
  it('adds days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(daysBetween('2026-12-02', '2027-01-02')).toBe(31)
  })
  it('classifies deadlines', () => {
    expect(dueState('2026-11-28', false, '2026-12-02')).toEqual({ kind: 'late', days: 4 })
    expect(dueState('2026-12-02', false, '2026-12-02').kind).toBe('today')
    expect(dueState('2026-12-05', false, '2026-12-02')).toEqual({ kind: 'soon', days: 3 })
    expect(dueState('2026-12-20', false, '2026-12-02').kind).toBe('later')
    expect(dueState('2026-11-01', true, '2026-12-02').kind).toBe('done')
  })
  it('allows yesterday (time zones) but not earlier', () => {
    expect(earliestAllowedDay(Date.UTC(2026, 11, 2, 10))).toBe('2026-12-01')
  })
})

describe('addMonths', () => {
  it('keeps the day, or clamps to the month end', () => {
    expect(addMonths('2026-01-15', 1)).toBe('2026-02-15')
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29')
    expect(addMonths('2026-12-05', 1)).toBe('2027-01-05')
    expect(nextRenewal('2026-03-10', 'yearly')).toBe('2027-03-10')
  })
})
