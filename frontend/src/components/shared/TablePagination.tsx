import { Button } from 'src/components/ui/button';

export type PageMeta = {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from?: number | null;
  to?: number | null;
};

export function pageMetaFromResponse(
  data: {
    current_page?: number;
    last_page?: number;
    per_page?: number;
    total?: number;
    from?: number | null;
    to?: number | null;
  },
  fallbackPage = 1,
  perPage = 10
): PageMeta {
  return {
    current_page: data.current_page ?? fallbackPage,
    last_page: data.last_page ?? 1,
    per_page: data.per_page ?? perPage,
    total: data.total ?? 0,
    from: data.from,
    to: data.to,
  };
}

type Props = {
  meta: PageMeta | null;
  onPageChange: (page: number) => void;
  disabled?: boolean;
};

export default function TablePagination({ meta, onPageChange, disabled }: Props) {
  if (!meta || meta.total <= 0) return null;

  const { current_page: page, last_page: last, total, from, to } = meta;

  return (
    <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">
        Showing {from ?? 0}–{to ?? 0} of {total}
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled || page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </Button>
        <span className="text-sm text-muted-foreground">
          Page {page} of {last}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled || page >= last}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
