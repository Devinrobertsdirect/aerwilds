// Stringing strikes together, the same way for every fighter. A strike that lands may flow early into a different kind of strike.
// Each kind works once in a string, a finisher ends it, and between people every link lands a little softer than the last.
export const KINDS_OF = ['light', 'rush', 'rise', 'low', 'air', 'heavy', 'end'];
export const LINK = { open: .6, recent: 1.3, fade: .88 };
/** Which kind a strike from the direction tables is. */
export const kindOf = name => name === 'rush' || name === 'rise' ? name : name.startsWith('low') ? 'low' : 'air';
/** left: seconds until the last strike is over; open: whether a landed strike has opened a link. */
export const canStrike = (left, open, used, kind) => left <= 0 || !!open && !used.has(kind);
