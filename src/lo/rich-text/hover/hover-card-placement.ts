/**
 * hover-card-placement.ts — where an open hover card goes (E69). It hangs under its term; it
 * moves left when it would pass the end edge, and opens above when it would be cut off
 * below. "Room" is what the reader can see: the window, less anything around the card that
 * clips (a scrolling text column, an accordion). `placeCard` is pure; `visibleRoom` reads
 * the page.
 */
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface CardPlacement {
  /** How far to move the card left, in px. */
  readonly shift: number;
  readonly isAbove: boolean;
}

/** The card keeps this far from the side edges. */
const EDGE_GAP_PX = 16;

/** Place `card`, measured in its default position under `term`, inside `room`. */
export function placeCard(card: Box, term: Box, room: Box): CardPlacement {
  const overflow = card.right - (room.right - EDGE_GAP_PX);
  const slack = card.left - (room.left + EDGE_GAP_PX);
  const gap = card.top - term.bottom;
  const topIfAbove = term.top - gap - (card.bottom - card.top);
  return {
    shift: Math.min(Math.max(overflow, 0), Math.max(slack, 0)),
    isAbove: card.bottom > room.bottom && topIfAbove >= room.top,
  };
}

const SCROLLS = /auto|scroll/;

/**
 * The part of the page a card in `element` can show in. Any ancestor that clips limits its
 * height; only one that scrolls limits its width, so a card in an ordinary accordion moves
 * sideways exactly as it did before.
 */
export function visibleRoom(element: Element): Box {
  // The layout viewport, not innerWidth: a phone zoomed out to show an overflow reports the
  // zoomed width there, and the card would be nudged short of the edge.
  const { clientWidth, clientHeight } = document.documentElement;
  let room: Box = { left: 0, top: 0, right: clientWidth, bottom: clientHeight };
  for (
    let parent = element.parentElement;
    parent !== null && parent !== document.body;
    parent = parent.parentElement
  ) {
    const { overflowX, overflowY } = getComputedStyle(parent);
    if (overflowY === 'visible' || overflowY === '') continue;
    const box = parent.getBoundingClientRect();
    const top = box.top + parent.clientTop;
    const left = box.left + parent.clientLeft;
    room = {
      ...room,
      top: Math.max(room.top, top),
      bottom: Math.min(room.bottom, top + parent.clientHeight),
      ...(SCROLLS.test(overflowX)
        ? {
            left: Math.max(room.left, left),
            right: Math.min(room.right, left + parent.clientWidth),
          }
        : {}),
    };
  }
  return room;
}
