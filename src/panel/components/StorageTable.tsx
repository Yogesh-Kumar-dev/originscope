import { Fragment, useMemo } from 'react';
import { createColumnHelper, createSortedRowModel, rowSortingFeature, sortFn_alphanumeric, sortFn_basic, tableFeatures, useTable } from '@tanstack/react-table';
import type { KvRow } from '../../shared/types';
import { formatBytes, prettyValue } from '../lib/classify';
import { useAreaRows } from '../stores/selectors';
import { useUi } from '../stores/ui';
import { Detail } from './Detail';
import { TypeTag } from './Tag';

// Features and columns live at module scope so their identity is stable.
const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic },
});
const helper = createColumnHelper<typeof features, KvRow>();
const columns = helper.columns([
  helper.accessor('key', { header: 'Key', sortFn: 'alphanumeric' }),
  helper.accessor('value', { header: 'Value', enableSorting: false }),
  helper.accessor('type', { header: 'Type', sortFn: 'alphanumeric' }),
  helper.accessor('size', { header: 'Size', sortFn: 'basic' }),
]);

export function StorageTable() {
  const area = useUi((s) => s.area);
  const filter = useUi((s) => s.filter);
  const selectedKey = useUi((s) => s.selectedKey);
  const select = useUi((s) => s.select);
  const all = useAreaRows();
  const rows = all[area];

  const data = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.key.toLowerCase().includes(q) || r.value.toLowerCase().includes(q));
  }, [rows, filter]);

  const table = useTable({ features, columns, data });

  if (all.error) return <div className="error">This frame blocks storage access: {all.error}</div>;
  if (rows.length === 0) return <div className="empty">No entries in {area === 'local' ? 'Local' : 'Session'} Storage.</div>;

  return (
    <table>
      <thead>
        {table.getHeaderGroups().map((g) => (
          <tr key={g.id}>
            {g.headers.map((h) => {
              const dir = h.column.getIsSorted();
              return (
                <th key={h.id} onClick={h.column.getToggleSortingHandler()}>
                  <table.FlexRender header={h} />
                  {dir === 'asc' ? ' ▲' : dir === 'desc' ? ' ▼' : ''}
                </th>
              );
            })}
          </tr>
        ))}
      </thead>
      <tbody>
        {table.getRowModel().rows.map((row) => {
          const { key, value, type, size } = row.original;
          const open = key === selectedKey;
          return (
            <Fragment key={row.id}>
              <tr aria-selected={open} onClick={() => select(open ? null : key)}>
                {row.getAllCells().map((cell) => (
                  <td key={cell.id}>
                    {cell.column.id === 'type' ? (
                      <TypeTag type={cell.getValue() as string} />
                    ) : cell.column.id === 'size' ? (
                      formatBytes(cell.getValue() as number)
                    ) : (
                      (cell.getValue() as string)
                    )}
                  </td>
                ))}
              </tr>
              {open && (
                <Detail cols={columns.length} meta={<><TypeTag type={type} /> {formatBytes(size)}</>} text={prettyValue(value, type)} copy={value}>
                  <button className="btn" onClick={() => useUi.getState().openDialog({ kind: 'edit', key })}>Edit</button>
                  <button className="btn danger" onClick={() => useUi.getState().openDialog({ kind: 'delete', key })}>Delete</button>
                </Detail>
              )}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}
