import { useState } from 'react';
import type { ReactNode } from 'react';
import { Card, CardContent, CardHeader } from '../components/Card/Card';
import { SegmentedControl } from '../components/SegmentedControl/SegmentedControl';
import { Table } from '../components/Table/Table';
import type { TableColumn } from '../components/Table/Table';
import { cx } from '../utils/cx';
import styles from './charts.module.css';

export interface ChartTableData {
  /**
   * `sortKey` names a row field holding the raw value to sort by (a timestamp behind a formatted
   * date). Without it, numeric columns sort by value and text columns by the chart's own order.
   */
  columns: Array<{ key: string; header: string; numeric?: boolean; sortKey?: string }>;
  rows: Array<Record<string, string | number>>;
}

export interface ChartPanelProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Extra header controls (left of the chart/table switch). */
  actions?: ReactNode;
  /** The chart. */
  children: ReactNode;
  /** The same data as a table: every chart has a table view. */
  table: ChartTableData;
  /** Refetching: keeps the previous render, dimmed. */
  loading?: boolean;
  className?: string;
}

/** A card holding one chart, with a switch to the same data as a table. */
export function ChartPanel({ title, subtitle, actions, children, table, loading, className }: ChartPanelProps) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  type Row = Record<string, string | number> & { __row: number };
  const columns: TableColumn<Row>[] = table.columns.map((c) => ({
    key: c.key,
    header: c.header,
    numeric: c.numeric,
    sortValue: c.sortKey ? (row) => row[c.sortKey!] : c.numeric ? (row) => row[c.key] : (row) => row.__row,
  }));
  // Rows are keyed by position, so repeated values in the first column can't collide.
  const rows: Row[] = table.rows.map((row, index) => ({ ...row, __row: index }));
  return (
    <Card className={className} fill>
      <CardHeader
        title={title}
        subtitle={subtitle}
        actions={
          <>
            {actions}
            <SegmentedControl
              aria-label="View"
              size="sm"
              value={view}
              onChange={setView}
              options={[
                { value: 'chart', label: 'Chart', icon: 'linechart', iconOnly: true },
                { value: 'table', label: 'Table', icon: 'table', iconOnly: true },
              ]}
            />
          </>
        }
      />
      <CardContent className={cx(styles.panelBody, loading && styles.panelLoading)} aria-busy={loading || undefined}>
        {view === 'chart' ? (
          children
        ) : (
          <Table
            caption={typeof title === 'string' ? title : 'Chart data'}
            columns={columns}
            rows={rows}
            rowKey={(row) => String(row.__row)}
            density="compact"
            stickyHeader
            maxHeight={320}
          />
        )}
      </CardContent>
    </Card>
  );
}
