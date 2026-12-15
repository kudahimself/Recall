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
 * Whether the grids are too wide to sit side by side in their box. Wrapped
 * onto lines of their own, each grid would keep the whole box's height and
 * the lines would spill out of the box over what follows (the code), so they
 * stand one under another instead, each giving up rows on its own.
 */
function useStacked(box: React.RefObject<HTMLDivElement | null>, tables: SqlTable[] | undefined): boolean {
  const [stacked, setStacked] = useState(false);
  useLayoutEffect(() => {
    const el = box.current;
    const host = el?.parentElement;
    if (!el || !host || typeof ResizeObserver === 'undefined') return;
    const grids = Array.from(el.children) as HTMLElement[];
    const measure = () => {
      const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
      const across = grids.reduce((sum, g) => sum + g.offsetWidth, 0) + gap * (grids.length - 1);
      // The room is the parent's, not the box's own width: beside a job the box is as wide as its grids, and narrows once they stack.
      const pad = getComputedStyle(host);
      const room = host.clientWidth - (parseFloat(pad.paddingLeft) || 0) - (parseFloat(pad.paddingRight) || 0);
      // Beside the verdict the box leaves no box of its own (width 0): the grids already stand one under another there.
      setStacked(grids.length > 1 && el.clientWidth > 0 && across > room);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    grids.forEach(g => observer.observe(g));
    return () => observer.disconnect();
  }, [box, tables]);
  return stacked;
}

/**
 * Each grid's name, header and first row, measured as its --grid-floor: in
 * the verdict's column a grid short of room keeps that much, however its
 * header wraps, so no grid is left showing a header or a name alone.
 */
function useFloors(box: React.RefObject<HTMLDivElement | null>, tables: SqlTable[] | undefined) {
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const grids = Array.from(el.children) as HTMLElement[];
    const measure = () => grids.forEach(g => {
      const parts = [g.querySelector('figcaption'), g.querySelector('thead'), g.querySelector('tbody tr')] as Array<HTMLElement | null>;
      const border = g.offsetHeight - g.clientHeight;
      g.style.setProperty('--grid-floor', `${parts.reduce((sum, p) => sum + (p?.offsetHeight ?? 0), border)}px`);
    });
    const observer = new ResizeObserver(measure);
    grids.forEach(g => g.querySelectorAll('thead, tbody tr:first-child').forEach(p => observer.observe(p)));
    return () => observer.disconnect();
  }, [box, tables]);
}

export const DataTables: React.FC<Props> = ({ tables }) => {
  const box = useRef<HTMLDivElement>(null);
  const stacked = useStacked(box, tables);
  useFloors(box, tables);
  if (!tables || tables.length === 0) return null;
  // A grid with rows to give up keeps at least its name, header and two rows.
  const tall = (t: SqlTable) => t.rows.length >= KEEP_ROWS;
  return (
    <div
      ref={box}
      className={[styles.tables, tables.some(tall) ? styles.keep : '', stacked ? styles.stacked : ''].filter(Boolean).join(' ')}
      aria-label="Sample data"
      data-shrink
    >
      {tables.map(t => { const decimals = columnDecimals(t); return (
        <figure className={[styles.table, tall(t) ? styles.tall : ''].filter(Boolean).join(' ')} key={t.name}>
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
                            {typeof cell === 'number' && decimals[c] > 0 ? cell.toFixed(decimals[c]) : String(cell)}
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
  );
};
