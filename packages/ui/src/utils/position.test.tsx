import { useRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { isAnchorHidden, layoutFloating, useFloatingPosition } from './position';

const view = { width: 1000, height: 800 };

function anchorAt(top: number, bottom: number, left = 100, right = 300) {
  return { top, bottom, left, right, width: right - left, height: bottom - top };
}

/*
 * jsdom has no layout, so the side choice is tested on the layout function, with the sizes the
 * hook would measure. MARGIN is 8 px: a side's room is its distance to the viewport edge minus 8.
 */
describe('layoutFloating', () => {
  it('stays on the preferred side when the element fits there', () => {
    const layout = layoutFloating(anchorAt(100, 140), { width: 300, height: 200, naturalHeight: 200 }, view, 'bottom-start', 0);
    expect(layout).toMatchObject({ placement: 'bottom-start', top: 140, left: 100, availableHeight: 652 });
  });

  it('flips when the element fits only on the other side', () => {
    const layout = layoutFloating(anchorAt(600, 640), { width: 300, height: 300, naturalHeight: 300 }, view, 'bottom-start', 0);
    expect(layout).toMatchObject({ placement: 'top-start', top: 300, availableHeight: 592 });
  });

  it('opens on the side with more room when it fits on neither, and is capped to that room', () => {
    // 152 px below the trigger, 592 px above, and a 700 px picker.
    const layout = layoutFloating(anchorAt(600, 640), { width: 300, height: 700, naturalHeight: 700 }, view, 'bottom-start', 0);
    expect(layout).toMatchObject({ placement: 'top-start', top: 8, availableHeight: 592 });
  });

  it('reads the natural height, not the sliver the cap squeezed it into', () => {
    // Capped to the 152 px below last time; lifted, it is 700 px tall.
    const layout = layoutFloating(anchorAt(600, 640), { width: 300, height: 152, naturalHeight: 700 }, view, 'bottom-start', 0);
    expect(layout).toMatchObject({ placement: 'top-start', top: 8, availableHeight: 592 });
    // Placed for the height it gets on that side: its bottom meets the trigger.
    expect(layout.top + layout.availableHeight).toBe(600);
  });

  it('keeps the preferred side when it has more room or the same', () => {
    const below = layoutFloating(anchorAt(100, 140), { width: 300, height: 652, naturalHeight: 700 }, view, 'bottom-start', 0);
    expect(below).toMatchObject({ placement: 'bottom-start', top: 140, availableHeight: 652 });
    // 392 px room on each side.
    const tie = layoutFloating(anchorAt(400, 400), { width: 300, height: 500, naturalHeight: 500 }, view, 'bottom', 0);
    expect(tie.placement).toBe('bottom');
  });

  it('flips sideways too', () => {
    const layout = layoutFloating(anchorAt(100, 140, 900, 950), { width: 200, height: 40, naturalHeight: 40 }, view, 'right', 4);
    expect(layout.placement).toBe('left');
    expect(layout.left).toBe(900 - 4 - 200);
  });
});

describe('anchorHidden', () => {
  it('is set when the anchor lies wholly outside the visible area', () => {
    const clip = { top: 100, right: 500, bottom: 300, left: 0 };
    expect(isAnchorHidden(anchorAt(150, 180), clip)).toBe(false);
    // Partly visible still counts as shown.
    expect(isAnchorHidden(anchorAt(80, 120), clip)).toBe(false);
    expect(isAnchorHidden(anchorAt(40, 70), clip)).toBe(true);
    expect(isAnchorHidden(anchorAt(320, 350), clip)).toBe(true);
    expect(isAnchorHidden(anchorAt(150, 180, 520, 600), clip)).toBe(true);
  });

  function Probe({ open }: { open: boolean }) {
    const anchorRef = useRef<HTMLButtonElement>(null);
    const floatingRef = useRef<HTMLDivElement>(null);
    const { anchorHidden } = useFloatingPosition(open, anchorRef, floatingRef);
    return (
      <>
        <div data-testid="pane" style={{ overflow: 'auto' }}>
          <button type="button" ref={anchorRef}>
            Trigger
          </button>
        </div>
        <div ref={floatingRef} data-testid="floating" data-anchor-hidden={String(anchorHidden)} />
      </>
    );
  }

  function setBox(element: HTMLElement, box: { top: number; bottom: number; left: number; right: number }) {
    element.getBoundingClientRect = () =>
      ({ ...box, x: box.left, y: box.top, width: box.right - box.left, height: box.bottom - box.top }) as DOMRect;
  }

  it('is set when the anchor scrolls out of a scrolling ancestor that is still inside the viewport', () => {
    const { rerender, unmount } = render(<Probe open={false} />);
    const pane = screen.getByTestId('pane');
    const trigger = screen.getByRole('button', { name: 'Trigger' });
    setBox(pane, { top: 100, bottom: 300, left: 0, right: 400 });
    for (const [name, value] of [
      ['clientTop', 0],
      ['clientLeft', 0],
      ['clientWidth', 400],
      ['clientHeight', 200],
    ] as const) {
      Object.defineProperty(pane, name, { configurable: true, value });
    }
    setBox(trigger, { top: 150, bottom: 180, left: 20, right: 120 });
    rerender(<Probe open />);
    const floating = screen.getByTestId('floating');
    expect(floating).toHaveAttribute('data-anchor-hidden', 'false');

    // Scrolled above the pane's top edge, though still well inside the 768 px window.
    setBox(trigger, { top: 40, bottom: 70, left: 20, right: 120 });
    fireEvent.scroll(pane);
    expect(floating).toHaveAttribute('data-anchor-hidden', 'true');

    setBox(trigger, { top: 150, bottom: 180, left: 20, right: 120 });
    fireEvent.scroll(pane);
    expect(floating).toHaveAttribute('data-anchor-hidden', 'false');
    unmount();
  });
});
