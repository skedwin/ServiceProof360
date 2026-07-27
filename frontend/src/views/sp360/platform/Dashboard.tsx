import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import BreadcrumbComp from 'src/layouts/full/shared/breadcrumb/BreadcrumbComp';
import CardBox from 'src/components/shared/CardBox';
import { Button } from 'src/components/ui/button';
import api from 'src/lib/api';

type Institution = {
  id: number;
  name: string;
  code: string;
  onboarding_status?: string;
  subscription_status?: string;
  locked_reason?: string | null;
  trial_ends_at?: string | null;
};

type Stats = {
  institutions_total: number;
  pending_approval: number;
  approved: number;
  locked: number;
  past_due: number;
  open_invites: number;
};

const BCrumb = [{ title: 'Platform dashboard' }];

export default function PlatformDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [pending, setPending] = useState<Institution[]>([]);
  const [locked, setLocked] = useState<Institution[]>([]);
  const [billing, setBilling] = useState<Institution[]>([]);
  const [trials, setTrials] = useState<Institution[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/api/platform/dashboard')
      .then((res) => {
        setStats(res.data.stats);
        setPending(res.data.pending_applications || []);
        setLocked(res.data.locked_institutions || []);
        setBilling(res.data.billing_attention || []);
        setTrials(res.data.trials_ending_soon || []);
      })
      .catch(() => setError('Unable to load platform dashboard.'));
  }, []);

  const cards = [
    { label: 'Institutions', value: stats?.institutions_total ?? '—' },
    { label: 'Pending approval', value: stats?.pending_approval ?? '—', to: '/platform/institutions?status=pending' },
    { label: 'Locked', value: stats?.locked ?? '—', to: '/platform/institutions?status=locked' },
    { label: 'Past due / unpaid', value: stats?.past_due ?? '—' },
    { label: 'Open invites', value: stats?.open_invites ?? '—' },
  ];

  return (
    <>
      <BreadcrumbComp title="Platform dashboard" items={BCrumb} />
      {error && <p className="mb-3 text-sm text-destructive">{error}</p>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 mb-6">
        {cards.map((card) => (
          <CardBox key={card.label} className="p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{card.label}</p>
            <p className="text-2xl font-semibold mt-1">{card.value}</p>
            {card.to && (
              <Link to={card.to} className="text-xs text-primary mt-2 inline-block">
                View
              </Link>
            )}
          </CardBox>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ListCard
          title="Pending applications"
          empty="No pending applications."
          rows={pending}
          actionLabel="Review"
        />
        <ListCard title="Locked institutions" empty="No locked institutions." rows={locked} actionLabel="Manage" />
        <ListCard
          title="Billing attention"
          empty="No past-due institutions."
          rows={billing}
          actionLabel="Open"
        />
        <ListCard
          title="Trials ending in 7 days"
          empty="No trials ending soon."
          rows={trials}
          actionLabel="Open"
          subtitle={(r) =>
            r.trial_ends_at ? `Ends ${new Date(r.trial_ends_at).toLocaleDateString()}` : undefined
          }
        />
      </div>
    </>
  );
}

function ListCard({
  title,
  empty,
  rows,
  actionLabel,
  subtitle,
}: {
  title: string;
  empty: string;
  rows: Institution[];
  actionLabel: string;
  subtitle?: (row: Institution) => string | undefined;
}) {
  return (
    <CardBox>
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-semibold">{title}</h2>
        <Button size="sm" variant="outline" asChild>
          <Link to="/platform/institutions">All</Link>
        </Button>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-2 border-b border-border/60 pb-2 last:border-0">
              <div className="min-w-0">
                <p className="font-medium truncate">{row.name}</p>
                <p className="text-xs text-muted-foreground">
                  {row.code}
                  {subtitle?.(row) ? ` · ${subtitle(row)}` : ''}
                  {row.locked_reason ? ` · ${row.locked_reason}` : ''}
                  {row.subscription_status ? ` · ${row.subscription_status}` : ''}
                </p>
              </div>
              <Button size="sm" variant="ghost" asChild>
                <Link to={`/platform/institutions/${row.id}`}>{actionLabel}</Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </CardBox>
  );
}
