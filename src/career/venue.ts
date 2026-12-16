import { VENUE_ORDER, type VenueId } from '../sim/venue';
import { placeOf, weekOf, type CareerState, type Offer } from './state';

/** Ab welcher Bekanntheit dich die Veranstalter an einen Ort holen. */
export const VENUE_FAME: Record<VenueId, number> = { ring: 0, warehouse: 10, garage: 25, roof: 40, ship: 55, cage: 70 };

/** Orte, die bei dieser Bekanntheit offen sind, in der Reihenfolge der Freischaltung. */
export function unlockedVenues(fame: number): VenueId[] {
  return VENUE_ORDER.filter((v) => fame >= VENUE_FAME[v]);
}

/**
 * Wo der gebuchte Kampf stattfindet (nicht gespeichert, nur abgeleitet): gegen den Rivalen und die ersten drei
 * im höchsten offenen Ort, sonst reihum nach Woche.
 */
export function careerVenue(c: CareerState, offer: Offer): VenueId {
  const open = unlockedVenues(c.fame);
  const place = placeOf(c, offer.opponent);
  if (offer.rival || (place > 0 && place <= 3)) return open[open.length - 1];
  return open[weekOf(c) % open.length];
}
