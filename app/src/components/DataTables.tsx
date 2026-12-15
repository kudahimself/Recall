import React, { useLayoutEffect, useRef, useState } from 'react';
import { SqlTable } from '../types';
import styles from './DataTables.module.css';

interface Props {
  tables?: SqlTable[];
}

/** A grid short of room keeps its header and this many rows (--table-min-h); one with fewer has nothing to give up. */
const KEEP_ROWS = 2;

/**
 * Read-only previews of the tables a SQL question reads from. Each grid caps
 * its height and scrolls inside itself, so a long table never pushes the
 * question past the desktop viewport.
 */
/** Decimal places per column, so 129 and 24.99 line up as 129.00 and 24.99. */
function columnDecimals(t: SqlTable): number[] {
  return t.columns.map((_, c) =>
    t.rows.reduce((max, row) => {
      const v = row[c];
      if (typeof v !== 'number' || Number.isInteger(v)) return max;
      return Math.max(max, String(v).split('.')[1]?.length ?? 0);
    }, 0),
  );
}

/**
 * A column name with a break opportunity at each camel-case hump and after
 * each underscore (EffectiveDate, order_date), so beside the verdict, where
 * headers may wrap, a long name can take two lines instead of widening the grid.
 */
function breakableName(name: string): React.ReactNode {
  const parts = name.split(/(?<=[a-z0-9])(?=[A-Z])|(?<=_)(?=.)/);
  return parts.map((part, i) => <React.Fragment key={i}>{i > 0 && <wbr />}{part}</React.Fragment>);
}

/**
 * Which line each grid sits on: side by side while they fit the room; short
 * of it, as many to a line as fit, or beside a job a line each. Left to wrap on their own, the lines would
 * each keep the whole box's height and spill out of it over what follows
 * (the code); as lines of their own, each gives up rows on its own.
 */
function useLines(box: React.RefObject<HTMLDivElement | null>, tables: SqlTable[] | undefined): number[] {
  const [lines, setLines] = useState<number[]>([]);
  const key = lines.join();
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !el.parentElement || typeof ResizeObserver === 'undefined') return;
    // The room is an ancestor's, not the box's own width: beside a job the box is as wide as its grids,
    // and beside the verdict neither the box nor (fill in the blanks) what holds it leaves a box at all.
    let host: HTMLElement = el.parentElement;
    while (host.parentElement && getComputedStyle(host).display === 'contents') host = host.parentElement;
    // Read afresh each time: a grid that changes line is a new element.
    const grids = () => Array.from(el.querySelectorAll('figure'));
    const measure = () => {
      const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
      const pad = getComputedStyle(host);
      const room = host.clientWidth - (parseFloat(pad.paddingLeft) || 0) - (parseFloat(pad.paddingRight) || 0);
      let line = 0;
      let used = 0;
      let next = grids().map(g => {
        const width = g.offsetWidth;
        if (used > 0 && used + gap + width > room) { line += 1; used = 0; }
        used += (used > 0 ? gap : 0) + width;
        return line;
      });
      // A row of their own the grids fill line by line. Sharing a row with what they are read
      // against (a job beside them), short of room they stand in one narrow column, a line each,
      // and leave the rest of the row to it.
      const row = getComputedStyle(el.parentElement!);
      const shared = el.parentElement!.children.length > 1 && row.display.includes('flex') && !row.flexDirection.startsWith('column');
      if (line > 0 && shared) next = next.map((_, i) => i);
      setLines(prev => (prev.join() === next.join() ? prev : next));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    grids().forEach(g => observer.observe(g));
    return () => observer.disconnect();
  }, [box, tables, key]);
  return lines;
}

/** A cell as the grid prints it. */
const cellText = (cell: SqlTable['rows'][number][number], decimals: number) =>
  typeof cell === 'number' && decimals > 0 ? cell.toFixed(decimals) : String(cell);

/**
 * About how wide the grids are side by side, in characters of the page's
 * type: each column as wide as its longest text plus its padding. A question
 * that stands its sample data beside the verdict gives that column this much
 * of the card (QuestionShell's `data`), so the code keeps the rest.
 */
export function sampleDataWidth(tables: SqlTable[] | undefined): number {
  if (!tables || tables.length === 0) return 0;
  const PAD = 2; // a cell's padding, and the gap between two grids, in characters
  const grid = (t: SqlTable) => {
    const decimals = columnDecimals(t);
    return t.columns.reduce(
      (sum, name, c) => sum + PAD + Math.max(name.length, ...t.rows.map(r => (r[c] === null ? 4 : cellText(r[c], decimals[c]).length))),
      0,
    );
  };
  return tables.reduce((sum, t) => sum + Math.max(grid(t), t.name.length + PAD), PAD * (tables.length - 1));
}

export const DataTables: React.FC<Props> = ({ tables }) => {
  const box = useRef<HTMLDivElement>(null);
  const lines = useLines(box, tables);
  if (!tables || tables.length === 0) return null;
  // A grid with rows to give up keeps at least its name, header and two rows.
  const tall = (t: SqlTable) => t.rows.length >= KEEP_ROWS;
  const groups: SqlTable[][] = [];
  tables.forEach((t, i) => { (groups[lines[i] ?? 0] ??= []).push(t); });
  return (
    <div
      ref={box}
      className={[styles.tables, tables.some(tall) ? styles.keep : '', groups.length > 1 ? styles.stacked : ''].filter(Boolean).join(' ')}
      aria-label="Sample data"
      data-shrink
      style={groups.length > 1 ? { '--table-lines': groups.length } as React.CSSProperties : undefined}
    >
      {groups.map((group, n) => (
        <div className={[styles.line, group.some(tall) ? styles.keepLine : ''].filter(Boolean).join(' ')} key={n}>
          {group.map(t => { const decimals = columnDecimals(t); return (
            <figure className={styles.table} key={t.name}>
              <figcaption className={styles.name}>{t.name}</figcaption>
              <div className={styles.scroll}>
                <table>
                  <thead>
                    <tr>
                      {t.columns.map(c => (
                        <th key={c} scope="col">{breakableName(c)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {t.rows.length === 0 ? (
                      <tr>
                        <td className={styles.empty} colSpan={t.columns.length}>(no rows)</td>
                      </tr>
                    ) : (
                      t.rows.map((row, r) => (
                        <tr key={r}>
                          {row.map((cell, c) =>
                            cell === null ? (
                              <td key={c} className={styles.null}>NULL</td>
                            ) : (
                              <td key={c} className={typeof cell === 'number' ? styles.num : /\s/.test(cell) ? styles.words : undefined}>
                                {cellText(cell, decimals[c])}
                              </td>
                            ),
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </figure>
          ); })}
        </div>
      ))}
    </div>
  );
};
