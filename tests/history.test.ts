import { describe, expect, it } from "vitest";
import { canRedo, canUndo, createHistory, pushHistory, redo, undo } from "../src/model/history";

describe("undo and redo", () => {
  it("walks backward and forward without aliasing snapshots", () => {
    const first = { n: 1, nested: { ok: true } };
    let history = createHistory(first, 50);
    first.n = 99;
    expect(history.present.n).toBe(1);

    history = pushHistory(history, { n: 2, nested: { ok: true } });
    history = pushHistory(history, { n: 3, nested: { ok: false } });
    history.present.nested.ok = true;
    expect(history.past.map((item) => item.n)).toEqual([1, 2]);
    expect(history.past[1]?.nested.ok).toBe(true);

    history = undo(history);
    expect(history.present.n).toBe(2);
    history = undo(history);
    expect(history.present.n).toBe(1);
    expect(canUndo(history)).toBe(false);
    expect(undo(history)).toBe(history);

    history = redo(history);
    expect(history.present.n).toBe(2);
    history = pushHistory(history, { n: 4, nested: { ok: true } });
    expect(history.future).toEqual([]);
    expect(canRedo(history)).toBe(false);
    expect(redo(history)).toBe(history);
  });

  it("drops the oldest entry past the limit", () => {
    let history = createHistory({ n: 0 }, 2);
    history = pushHistory(history, { n: 1 });
    history = pushHistory(history, { n: 2 });
    history = pushHistory(history, { n: 3 });
    expect(history.past.map((item) => item.n)).toEqual([1, 2]);
    expect(history.present.n).toBe(3);
    history = undo(history);
    history = undo(history);
    expect(history.present.n).toBe(1);
    expect(canRedo(history)).toBe(true);
  });
});
