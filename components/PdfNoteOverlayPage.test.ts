import { describe, expect, it } from 'vitest';

import { getPdfNoteMousePopoverStyle, getPdfNotePinnedPopoverStyle } from './PdfNoteOverlayPage';

describe('getPdfNoteMousePopoverStyle', () => {
  it('places the hover popup beside and below the mouse when there is room', () => {
    expect(
      getPdfNoteMousePopoverStyle({
        mouse: { x: 240, y: 120 },
        viewportHeight: 800,
        viewportWidth: 1000,
      })
    ).toMatchObject({
      left: 252,
      position: 'fixed',
      top: 132,
      width: 300,
    });
  });

  it('flips the hover popup above the note when the bottom edge would overflow', () => {
    expect(
      getPdfNoteMousePopoverStyle({
        mouse: { x: 240, y: 650 },
        viewportHeight: 800,
        viewportWidth: 1000,
      })
    ).toMatchObject({
      top: 458,
    });
  });

  it('clamps the hover popup inside the viewport horizontally', () => {
    expect(
      getPdfNoteMousePopoverStyle({
        mouse: { x: 320, y: 120 },
        viewportHeight: 800,
        viewportWidth: 360,
      })
    ).toMatchObject({
      left: 44,
    });
  });
});

describe('getPdfNotePinnedPopoverStyle', () => {
  it('attaches the pinned popup below the highlighted text when there is room', () => {
    expect(
      getPdfNotePinnedPopoverStyle({
        anchor: { bottom: 160, height: 20, left: 200, right: 420, top: 140, width: 220 },
        viewportHeight: 800,
        viewportWidth: 1000,
      })
    ).toMatchObject({
      left: 160,
      position: 'fixed',
      top: 172,
      width: 300,
    });
  });

  it('flips the pinned popup above the highlighted text when below would overflow', () => {
    expect(
      getPdfNotePinnedPopoverStyle({
        anchor: { bottom: 760, height: 20, left: 200, right: 420, top: 740, width: 220 },
        viewportHeight: 800,
        viewportWidth: 1000,
      })
    ).toMatchObject({
      top: 728,
      transform: 'translateY(-100%)',
    });
  });

  it('clamps the pinned popup inside the viewport horizontally', () => {
    expect(
      getPdfNotePinnedPopoverStyle({
        anchor: { bottom: 160, height: 20, left: 0, right: 40, top: 140, width: 40 },
        viewportHeight: 800,
        viewportWidth: 1000,
      })
    ).toMatchObject({
      left: 16,
    });
  });
});
