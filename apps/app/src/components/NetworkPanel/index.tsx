import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { colorValues } from '@radar/design-system';
import { Search, X, ArrowUp, ArrowDown } from 'lucide-react';
import { NetworkDetailPanel } from '../NetworkDetailPanel';
import {
  METHOD_COLORS,
  statusColor,
  formatDuration,
  formatTime,
  truncateUrl,
  urlHost,
} from '../../utils';
import type { NetworkEntry } from '../../types';

type NetworkPanelProps = {
  requests: NetworkEntry[];
  connected: boolean;
  selectedRequest: string | null;
  onSelectRequest: (id: string | null) => void;
};

type SortColumn = 'method' | 'url' | 'status' | 'time' | 'timestamp';
type SortDirection = 'asc' | 'desc';

const ROW_HEIGHT = 35;
const MIN_DETAIL_WIDTH = 280;
const MAX_DETAIL_WIDTH = 800;
const DEFAULT_DETAIL_WIDTH = 420;

const getMethodLabel = (req: NetworkEntry): string =>
  req.graphql ? req.graphql.operationType.toUpperCase() : req.method;

const getUrlLabel = (req: NetworkEntry): string =>
  req.graphql?.operationName ?? req.url;

const sortRequests = (
  items: NetworkEntry[],
  column: SortColumn | null,
  direction: SortDirection,
): NetworkEntry[] => {
  if (!column) return items;
  const sorted = [...items];
  const dir = direction === 'asc' ? 1 : -1;

  sorted.sort((a, b) => {
    switch (column) {
      case 'method':
        return getMethodLabel(a).localeCompare(getMethodLabel(b)) * dir;
      case 'url':
        return getUrlLabel(a).localeCompare(getUrlLabel(b)) * dir;
      case 'status':
        return ((a.status ?? 0) - (b.status ?? 0)) * dir;
      case 'time':
        return ((a.duration ?? 0) - (b.duration ?? 0)) * dir;
      case 'timestamp':
        return (a.timestamp - b.timestamp) * dir;
      default:
        return 0;
    }
  });

  return sorted;
};

export const NetworkPanel = ({
  requests,
  connected,
  selectedRequest,
  onSelectRequest,
}: NetworkPanelProps) => {
  const parentRef = useRef<HTMLDivElement>(null);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortColumn, setSortColumn] = useState<SortColumn | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [detailWidth, setDetailWidth] = useState(DEFAULT_DETAIL_WIDTH);
  const resizingRef = useRef(false);
  const selected = requests.find(r => r.id === selectedRequest);

  const filteredRequests = useMemo(() => {
    if (!searchQuery.trim()) return requests;
    const q = searchQuery.toLowerCase();
    return requests.filter(r => {
      const method = r.graphql
        ? r.graphql.operationType.toLowerCase()
        : r.method.toLowerCase();
      const url = r.url.toLowerCase();
      const opName = r.graphql?.operationName?.toLowerCase() ?? '';
      return method.includes(q) || url.includes(q) || opName.includes(q);
    });
  }, [requests, searchQuery]);

  const sortedRequests = useMemo(
    () => sortRequests(filteredRequests, sortColumn, sortDirection),
    [filteredRequests, sortColumn, sortDirection],
  );

  const virtualizer = useVirtualizer({
    count: sortedRequests.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 20,
  });

  const handleScroll = useCallback(() => {
    const el = parentRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 50;
    setShouldAutoScroll(atBottom);
  }, []);

  useEffect(() => {
    if (
      !selectedRequest &&
      shouldAutoScroll &&
      sortedRequests.length > 0 &&
      !sortColumn
    ) {
      virtualizer.scrollToIndex(sortedRequests.length - 1, { align: 'end' });
    }
  }, [
    sortedRequests.length,
    selectedRequest,
    shouldAutoScroll,
    virtualizer,
    sortColumn,
  ]);

  const handleSort = useCallback(
    (column: SortColumn) => {
      if (sortColumn === column) {
        if (sortDirection === 'desc') {
          // Third click: reset sort
          setSortColumn(null);
          setSortDirection('asc');
        } else {
          setSortDirection('desc');
        }
      } else {
        setSortColumn(column);
        setSortDirection('asc');
      }
    },
    [sortColumn, sortDirection],
  );

  const handleResizeStart = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      resizingRef.current = true;
      const startX = e.clientX;
      const startWidth = detailWidth;

      const handleMouseMove = (moveEvent: MouseEvent) => {
        if (!resizingRef.current) return;
        const delta = startX - moveEvent.clientX;
        const newWidth = Math.min(
          MAX_DETAIL_WIDTH,
          Math.max(MIN_DETAIL_WIDTH, startWidth + delta),
        );
        setDetailWidth(newWidth);
      };

      const handleMouseUp = () => {
        resizingRef.current = false;
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      };

      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    },
    [detailWidth],
  );

  const SortIcon = ({ column }: { column: SortColumn }) => {
    if (sortColumn !== column) return null;
    return sortDirection === 'asc' ? (
      <ArrowUp size={10} className="inline ml-0.5" />
    ) : (
      <ArrowDown size={10} className="inline ml-0.5" />
    );
  };

  return (
    <div className="flex-1 flex overflow-hidden">
      {/* Request list */}
      <div
        className={`flex-1 flex flex-col overflow-hidden ${
          selectedRequest ? 'border-r border-border-default' : ''
        }`}
      >
        {/* Search bar */}
        <div className="flex items-center px-3 py-1.5 border-b border-border-subtle bg-bg-base shrink-0 gap-2">
          <Search size={14} className="text-text-disabled shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Filter by URL, method, or operation..."
            className="flex-1 bg-transparent border-none outline-none text-xs text-text-primary placeholder:text-text-disabled"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="bg-transparent border-none cursor-pointer p-0 flex items-center text-text-disabled hover:text-text-primary transition-colors"
            >
              <X size={14} />
            </button>
          )}
          <span className="text-detail text-text-disabled shrink-0">
            {filteredRequests.length}/{requests.length}
          </span>
        </div>

        {/* Column headers — clickable for sorting */}
        <div className="flex px-4 py-2 border-b border-border-default text-detail text-text-disabled font-semibold shrink-0 bg-bg-base z-sticky select-none">
          <span
            className="w-[100px] cursor-pointer hover:text-text-secondary transition-colors"
            onClick={() => handleSort('timestamp')}
          >
            Date/Time
            <SortIcon column="timestamp" />
          </span>
          <span
            className="w-[108px] cursor-pointer hover:text-text-secondary transition-colors"
            onClick={() => handleSort('method')}
          >
            Method
            <SortIcon column="method" />
          </span>
          <span
            className="flex-1 cursor-pointer hover:text-text-secondary transition-colors"
            onClick={() => handleSort('url')}
          >
            URL
            <SortIcon column="url" />
          </span>
          <span
            className="w-[60px] text-right cursor-pointer hover:text-text-secondary transition-colors"
            onClick={() => handleSort('status')}
          >
            Status
            <SortIcon column="status" />
          </span>
          <span
            className="w-[80px] text-right cursor-pointer hover:text-text-secondary transition-colors"
            onClick={() => handleSort('time')}
          >
            Time
            <SortIcon column="time" />
          </span>
        </div>

        {sortedRequests.length === 0 ? (
          <div className="flex items-center justify-center flex-1 text-text-tertiary">
            {searchQuery
              ? 'No requests match the filter.'
              : connected
              ? 'No network requests yet.'
              : 'Waiting for React Native app to connect...'}
          </div>
        ) : (
          <div
            ref={parentRef}
            className="flex-1 overflow-auto"
            onScroll={handleScroll}
          >
            <div
              style={{
                height: `${virtualizer.getTotalSize()}px`,
                width: '100%',
                position: 'relative',
              }}
            >
              {virtualizer.getVirtualItems().map(virtualRow => {
                const req = sortedRequests[virtualRow.index];
                return (
                  <div
                    key={virtualRow.key}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: `${virtualRow.size}px`,
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                  >
                    <div
                      onClick={() =>
                        onSelectRequest(
                          selectedRequest === req.id ? null : req.id,
                        )
                      }
                      className={`flex px-4 py-[7px] border-b border-border-subtle cursor-pointer items-center transition-colors ${
                        selectedRequest === req.id
                          ? 'bg-bg-elevated'
                          : 'bg-transparent hover:bg-bg-surface'
                      }`}
                    >
                      <span className="w-[100px] text-text-disabled text-xs font-mono">
                        {formatTime(req.timestamp)}
                      </span>
                      <span className="w-[108px] flex items-center gap-1.5 text-detail font-bold">
                        <span
                          style={{
                            color: req.graphql
                              ? METHOD_COLORS[
                                  req.graphql.operationType.toUpperCase()
                                ] ?? colorValues['text-secondary']
                              : METHOD_COLORS[req.method] ??
                                colorValues['text-secondary'],
                          }}
                        >
                          {req.graphql
                            ? req.graphql.operationType.toUpperCase()
                            : req.method}
                        </span>
                        {req.graphql && (
                          <span
                            className="text-[9px] font-semibold px-1 py-px rounded"
                            style={{
                              color: colorValues['method-mutation'],
                              backgroundColor: `${colorValues['method-mutation']}1A`,
                            }}
                          >
                            GQL
                          </span>
                        )}
                      </span>
                      <span className="flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-text-primary">
                        {req.graphql?.operationName
                          ? req.graphql.operationName
                          : truncateUrl(req.url)}
                        <span className="ml-2 text-detail text-text-disabled">
                          {urlHost(req.url)}
                        </span>
                      </span>
                      <span
                        className="w-[60px] text-right font-semibold"
                        style={{
                          color: req.pending
                            ? colorValues['text-disabled']
                            : statusColor(req.status),
                        }}
                      >
                        {req.pending ? '...' : req.status || 'ERR'}
                      </span>
                      <span className="w-[80px] text-right text-text-disabled text-xs">
                        {formatDuration(req.duration)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Resize handle + Detail panel */}
      {selected && (
        <>
          <div
            onMouseDown={handleResizeStart}
            className="w-1 cursor-col-resize hover:bg-blue-500/30 active:bg-blue-500/50 transition-colors shrink-0"
          />
          <NetworkDetailPanel
            request={selected}
            onClose={() => onSelectRequest(null)}
            width={detailWidth}
          />
        </>
      )}
    </div>
  );
};
