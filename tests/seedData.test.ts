import { describe, expect, it } from 'vitest';
import {
  INITIAL_GROUPS,
  INITIAL_PLAYERS,
  INITIAL_MATCHES,
  INITIAL_BILLING,
  LEGACY_GROUP_ID_MAP,
  normalizeGroupId,
} from '@/context/academy/seedData';

// The demo data is what the site shows without Firebase (and what new developers see first),
// so it must hang together: every child in an existing group, every bill for an existing child.
describe('demo data', () => {
  const groupIds = new Set(INITIAL_GROUPS.map((g) => g.id));
  const playerIds = new Set(INITIAL_PLAYERS.map((p) => p.id));

  it('has groups with a name, a fee and a unique id', () => {
    expect(INITIAL_GROUPS.length).toBeGreaterThan(0);
    expect(groupIds.size).toBe(INITIAL_GROUPS.length);
    for (const g of INITIAL_GROUPS) {
      expect(g.name.trim()).not.toBe('');
      expect(g.monthlyFee).toBeGreaterThan(0);
    }
  });

  it('puts every player in an existing group', () => {
    for (const p of INITIAL_PLAYERS) {
      expect(groupIds.has(normalizeGroupId(p.groupId)), `${p.id} → ${p.groupId}`).toBe(true);
    }
  });

  it('links every bill to an existing player with a positive amount', () => {
    for (const b of INITIAL_BILLING) {
      expect(playerIds.has(b.playerId), `${b.id} → ${b.playerId}`).toBe(true);
      expect(b.amount).toBeGreaterThan(0);
    }
  });

  it('schedules every match for an existing group', () => {
    for (const m of INITIAL_MATCHES) {
      expect(groupIds.has(normalizeGroupId(m.groupId)), `${m.id} → ${m.groupId}`).toBe(true);
    }
  });
});

describe('normalizeGroupId', () => {
  it('maps old group ids to the current ones', () => {
    for (const [oldId, newId] of Object.entries(LEGACY_GROUP_ID_MAP)) {
      expect(normalizeGroupId(oldId)).toBe(newId);
    }
  });

  it('leaves current ids alone', () => {
    for (const g of INITIAL_GROUPS) {
      expect(normalizeGroupId(g.id)).toBe(g.id);
    }
  });
});
