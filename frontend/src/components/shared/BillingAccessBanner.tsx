import { Link } from 'react-router';
import { useAuth } from 'src/context/AuthContext';

export default function BillingAccessBanner() {
  const { user, can } = useAuth();
  const org = user?.organization;

  if (!org || (user?.is_platform_admin && !user?.is_impersonating)) {
    return null;
  }

  const trialEnds = org.trial_ends_at ? new Date(org.trial_ends_at) : null;
  const daysLeft =
    trialEnds && !Number.isNaN(trialEnds.getTime())
      ? Math.ceil((trialEnds.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
      : null;

  const showTrial =
    org.subscription_status === 'trialing' && daysLeft !== null && daysLeft >= 0 && daysLeft <= 7;
  const showPastDue = ['past_due', 'unpaid', 'canceled'].includes(org.subscription_status || '');
  const showLocked = Boolean(org.is_locked);

  if (!showTrial && !showPastDue && !showLocked) {
    return null;
  }

  let message = '';
  let tone = 'border-amber-200 bg-amber-50 text-amber-950';

  if (showLocked) {
    tone = 'border-rose-200 bg-rose-50 text-rose-950';
    message =
      org.locked_reason === 'billing'
        ? 'Your institution is locked due to billing. Update payment to restore access.'
        : `Your institution is locked${org.locked_reason ? `: ${org.locked_reason}` : ''}.`;
  } else if (showPastDue) {
    tone = 'border-rose-200 bg-rose-50 text-rose-950';
    message = `Subscription status: ${org.subscription_status}. Please update billing to avoid interruption.`;
  } else if (showTrial) {
    message = `Trial ends in ${daysLeft} day${daysLeft === 1 ? '' : 's'}. Subscribe to keep full access.`;
  }

  return (
    <div className={`mb-4 rounded-lg border px-4 py-3 text-sm flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between ${tone}`}>
      <p>{message}</p>
      {can('manage settings') && (
        <Link to="/settings" className="font-medium underline underline-offset-2 shrink-0">
          Go to billing
        </Link>
      )}
    </div>
  );
}
