export interface SessionCheckinRow {
  attendee_id: string;
  agenda_item_id: string;
  direction: 'in' | 'out';
  scanned_at: string;
}

export interface AgendaDurationMeta {
  id: string;
  start_time?: string | null;
  end_time?: string | null;
}

function parseClockToMinutes(raw?: string | null): number | null {
  if (!raw) return null;
  const s = String(raw).trim().toUpperCase();
  const match = s.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/);
  if (!match) return null;
  let hr = Number(match[1]);
  const min = Number(match[2]);
  const ampm = match[3];
  if (ampm === 'PM' && hr < 12) hr += 12;
  if (ampm === 'AM' && hr === 12) hr = 0;
  return hr * 60 + min;
}

export function getScheduledMinutes(item?: AgendaDurationMeta | null): number {
  if (!item) return 60;
  const a = parseClockToMinutes(item.start_time);
  const b = parseClockToMinutes(item.end_time);
  if (a !== null && b !== null && b > a) {
    return Math.max(15, b - a);
  }
  return 60;
}

export function computeSessionStatsAndHours(
  logs: SessionCheckinRow[],
  agendaItems: AgendaDurationMeta[]
) {
  const agendaMap = new Map(agendaItems.map((a) => [a.id, getScheduledMinutes(a)]));

  // Sort chronologically
  const sorted = [...logs].sort(
    (a, b) => new Date(a.scanned_at).getTime() - new Date(b.scanned_at).getTime()
  );

  // Track occupancy per session
  const sessionInsideSet = new Map<string, Set<string>>();
  const sessionEnteredSet = new Map<string, Set<string>>();

  // Track open IN timestamp per attendee+session
  const openIn = new Map<string, number>();
  const attendeeMinutes = new Map<string, number>();
  const attendeeSessionsSet = new Map<string, Set<string>>();

  for (const row of sorted) {
    if (!sessionInsideSet.has(row.agenda_item_id)) {
      sessionInsideSet.set(row.agenda_item_id, new Set());
      sessionEnteredSet.set(row.agenda_item_id, new Set());
    }
    const inside = sessionInsideSet.get(row.agenda_item_id)!;
    const entered = sessionEnteredSet.get(row.agenda_item_id)!;
    const key = `${row.attendee_id}|${row.agenda_item_id}`;
    const ts = new Date(row.scanned_at).getTime();

    if (row.direction === 'in') {
      inside.add(row.attendee_id);
      entered.add(row.attendee_id);
      if (!attendeeSessionsSet.has(row.attendee_id)) {
        attendeeSessionsSet.set(row.attendee_id, new Set());
      }
      attendeeSessionsSet.get(row.attendee_id)!.add(row.agenda_item_id);
      if (!openIn.has(key)) openIn.set(key, ts);
    } else {
      inside.delete(row.attendee_id);
      const startTs = openIn.get(key);
      if (startTs !== undefined && ts >= startTs) {
        const diffMins = Math.max(15, Math.round((ts - startTs) / 60_000));
        attendeeMinutes.set(row.attendee_id, (attendeeMinutes.get(row.attendee_id) || 0) + diffMins);
        openIn.delete(key);
      }
    }
  }

  // Credit scheduled session duration for attendees who scanned IN without an explicit OUT scan
  for (const [key] of openIn.entries()) {
    const [attendeeId, agendaId] = key.split('|');
    const fallbackMins = agendaMap.get(agendaId) || 60;
    attendeeMinutes.set(attendeeId, (attendeeMinutes.get(attendeeId) || 0) + fallbackMins);
  }

  const byAttendee = new Map<string, { sessionsCount: number; accreditedHours: number }>();
  for (const [attendeeId, set] of attendeeSessionsSet.entries()) {
    const mins = attendeeMinutes.get(attendeeId) || 0;
    byAttendee.set(attendeeId, {
      sessionsCount: set.size,
      accreditedHours: Number((mins / 60).toFixed(2)),
    });
  }

  const bySession = new Map<string, { insideCount: number; totalEntered: number }>();
  for (const agendaId of new Set([...agendaItems.map((a) => a.id), ...sessionInsideSet.keys()])) {
    bySession.set(agendaId, {
      insideCount: sessionInsideSet.get(agendaId)?.size || 0,
      totalEntered: sessionEnteredSet.get(agendaId)?.size || 0,
    });
  }

  return { byAttendee, bySession };
}
