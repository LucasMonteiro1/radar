import { useMemo, useCallback, useState } from 'react';
import { Copy, Check, Terminal } from 'lucide-react';

import { DetailRow } from '../DetailRow';
import { DetailSection } from '../DetailSection';
import { ValueRenderer } from '../ValueRenderer';
import { ResponseBodyRenderer } from '../ResponseBodyRenderer';
import { formatTime, formatDuration, buildCurlCommand } from '../../utils';
import { METHOD_COLORS } from '../../utils/methodColors';
import { statusColor } from '../../utils/statusColor';
import type { NetworkEntry } from '../../types';

type NetworkDetailPanelProps = {
  request: NetworkEntry;
  onClose: () => void;
  width?: number;
};

const stringifyBody = (body: unknown): string =>
  typeof body === 'string' ? body : JSON.stringify(body, null, 2);

const getResponseCopyText = (body: unknown): string | undefined => {
  if (typeof body === 'string') {
    if (body.startsWith('data:image/') || body.startsWith('[Binary:')) {
      return undefined;
    }
    return body;
  }
  if (typeof body === 'object' && body !== null) {
    return stringifyBody(body);
  }
  return undefined;
};

const parseQueryParams = (url: string): Array<[string, string]> => {
  try {
    const searchParams = new URL(url).searchParams;
    return Array.from(searchParams.entries());
  } catch {
    return [];
  }
};

const getGraphQLQuery = (body: unknown): string | null => {
  if (typeof body === 'object' && body !== null && 'query' in body) {
    const { query } = body as { query: string };
    return typeof query === 'string' ? query : null;
  }
  return null;
};

export const NetworkDetailPanel = ({
  request,
  onClose,
  width,
}: NetworkDetailPanelProps) => {
  const [curlCopied, setCurlCopied] = useState(false);

  const queryParams = useMemo(
    () => parseQueryParams(request.url),
    [request.url],
  );
  const graphqlQuery = useMemo(
    () => (request.graphql ? getGraphQLQuery(request.requestBody) : null),
    [request.graphql, request.requestBody],
  );

  const curlCommand = useMemo(() => buildCurlCommand(request), [request]);

  const handleCopyCurl = useCallback(() => {
    navigator.clipboard.writeText(curlCommand).then(() => {
      setCurlCopied(true);
      setTimeout(() => setCurlCopied(false), 1500);
    });
  }, [curlCommand]);

  const methodLabel = request.graphql
    ? request.graphql.operationType.toUpperCase()
    : request.method;
  const methodColor = METHOD_COLORS[methodLabel] ?? METHOD_COLORS['GET'];

  const statusText = (() => {
    if (request.status) return `${request.status} ${request.statusText ?? ''}`;
    if (request.pending) return 'Pending...';
    return 'Failed';
  })();

  const statusStyle = (() => {
    if (request.status) return statusColor(request.status);
    if (request.pending) return undefined;
    return statusColor(0);
  })();

  return (
    <div
      className="overflow-auto p-4 shrink-0"
      style={{ width: width ? `${width}px` : 'var(--detail-panel-width)' }}
    >
      <div className="flex justify-between items-center mb-4">
        <span className="text-sm font-semibold">Request Detail</span>
        <button
          type="button"
          onClick={onClose}
          className="bg-transparent border-none text-text-tertiary cursor-pointer text-base hover:text-text-primary transition-colors"
        >
          &#x2715;
        </button>
      </div>

      {/* Summary bar */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <span
          className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase"
          style={{ color: methodColor, backgroundColor: `${methodColor}1A` }}
        >
          {methodLabel}
        </span>
        {request.graphql && (
          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase text-text-secondary bg-bg-surface">
            GQL
          </span>
        )}
        <span
          className="text-xs font-semibold"
          style={statusStyle ? { color: statusStyle } : undefined}
        >
          {statusText}
        </span>
        {request.duration !== undefined && (
          <span className="text-xs text-text-tertiary">
            {formatDuration(request.duration)}
          </span>
        )}
      </div>

      {/* Copy as cURL button */}
      <button
        type="button"
        onClick={handleCopyCurl}
        className="flex items-center gap-1.5 px-2.5 py-1.5 mb-4 rounded-md bg-bg-elevated border border-border-subtle text-xs text-text-secondary cursor-pointer hover:bg-bg-overlay hover:text-text-primary transition-colors w-full justify-center"
      >
        {curlCopied ? (
          <>
            <Check size={13} className="text-status-success" />
            <span className="text-status-success">Copied!</span>
          </>
        ) : (
          <>
            <Terminal size={13} />
            <span>Copy as cURL</span>
            <Copy size={11} className="ml-auto opacity-50" />
          </>
        )}
      </button>

      {/* URL */}
      <DetailSection title="URL" copyText={request.url}>
        <span className="text-xs text-text-primary break-all">
          {request.url}
        </span>
        {queryParams.length > 0 && (
          <div className="mt-2 border-t border-border-subtle pt-2">
            <span className="text-[10px] font-bold text-text-secondary uppercase tracking-[0.5px] mb-1 block">
              Query Parameters
            </span>
            {queryParams.map(([key, value], i) => (
              <DetailRow key={`${key}-${i}`} label={key} value={value} />
            ))}
          </div>
        )}
      </DetailSection>

      {/* General */}
      <DetailSection title="General">
        <DetailRow label="Method" value={request.method} />
        <DetailRow
          label="Protocol"
          value={request.graphql ? 'GraphQL' : 'HTTP'}
        />
        {request.graphql?.operationName && (
          <DetailRow
            label="Operation Name"
            value={request.graphql.operationName}
          />
        )}
        <DetailRow label="Time" value={formatTime(request.timestamp)} />
      </DetailSection>

      {/* GraphQL Query */}
      {graphqlQuery && (
        <DetailSection title="GraphQL Query" copyText={graphqlQuery}>
          <pre className="m-0 whitespace-pre-wrap break-all text-text-primary text-xs leading-relaxed font-mono">
            {graphqlQuery}
          </pre>
        </DetailSection>
      )}

      {/* Request Headers */}
      {request.requestHeaders &&
        Object.keys(request.requestHeaders).length > 0 && (
          <DetailSection title="Request Headers" collapsible defaultCollapsed>
            {Object.entries(request.requestHeaders).map(([k, v]) => (
              <DetailRow key={k} label={k} value={v} />
            ))}
          </DetailSection>
        )}

      {/* Request Body */}
      {request.requestBody !== undefined && (
        <DetailSection
          title="Request Body"
          copyText={stringifyBody(request.requestBody)}
        >
          <ValueRenderer value={request.requestBody} inline={false} />
        </DetailSection>
      )}

      {/* Response Headers */}
      {request.responseHeaders &&
        Object.keys(request.responseHeaders).length > 0 && (
          <DetailSection title="Response Headers" collapsible defaultCollapsed>
            {Object.entries(request.responseHeaders).map(([k, v]) => (
              <DetailRow key={k} label={k} value={v} />
            ))}
          </DetailSection>
        )}

      {/* Response Body */}
      {request.responseBody !== undefined && (
        <DetailSection
          title="Response Body"
          copyText={getResponseCopyText(request.responseBody)}
        >
          <ResponseBodyRenderer
            body={request.responseBody}
            contentType={request.responseHeaders?.['content-type']}
          />
        </DetailSection>
      )}
    </div>
  );
};
