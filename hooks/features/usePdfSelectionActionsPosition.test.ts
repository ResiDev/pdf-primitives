import { describe, expect, it } from 'vitest';

import { getPdfSelectionActionsPosition, getPdfSelectionActionsStyle } from './usePdfSelectionActionsPosition';

const anchor = {
  bottom: 140,
  top: 120,
  x: 200,
};

describe('getPdfSelectionActionsPosition', () => {
  it('centers the actions on the selection anchor when there is room', () => {
    expect(
      getPdfSelectionActionsPosition({
        anchor,
        elementHeight: 40,
        elementWidth: 120,
        parentWidth: 500,
      })
    ).toEqual({
      left: 200,
      placeAbove: true,
      top: 72,
    });
  });

  it('places the actions below the selection when above would overflow', () => {
    expect(
      getPdfSelectionActionsPosition({
        anchor: { bottom: 36, top: 16, x: 200 },
        elementHeight: 40,
        elementWidth: 120,
        parentWidth: 500,
      })
    ).toMatchObject({
      placeAbove: false,
      top: 44,
    });
  });

  it('clamps the actions inside the parent horizontally', () => {
    expect(
      getPdfSelectionActionsPosition({
        anchor: { ...anchor, x: 480 },
        elementHeight: 40,
        elementWidth: 120,
        parentWidth: 500,
      })
    ).toMatchObject({
      left: 432,
    });
  });
});

describe('getPdfSelectionActionsStyle', () => {
  it('hides the actions until measurement has produced a position', () => {
    expect(getPdfSelectionActionsStyle({ position: null, selection: { anchor } })).toMatchObject({
      left: 200,
      top: 120,
      visibility: 'hidden',
    });
  });
});
