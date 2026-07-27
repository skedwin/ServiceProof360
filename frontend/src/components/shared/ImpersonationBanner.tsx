import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from 'src/components/ui/button';
import { useAuth } from 'src/context/AuthContext';

export default function ImpersonationBanner() {
  const { user, exitInstitution } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  if (!user?.is_platform_admin || !user.is_impersonating) {
    return null;
  }

  const orgName = user.acting_organization?.name || user.organization?.name || 'institution';
  const orgCode = user.acting_organization?.code || user.organization?.code;

  const onExit = async () => {
    setBusy(true);
    try {
      await exitInstitution();
      navigate('/platform/institutions', { replace: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-4 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <p>
        Viewing as <span className="font-semibold">{orgName}</span>
        {orgCode ? ` (${orgCode})` : ''}. Platform admin session is still active.
      </p>
      <div className="flex flex-wrap gap-2 shrink-0">
        <Button size="sm" variant="outline" asChild>
          <Link to="/platform/institutions">Switch institution</Link>
        </Button>
        <Button size="sm" onClick={onExit} disabled={busy}>
          {busy ? 'Exiting…' : 'Exit to platform'}
        </Button>
      </div>
    </div>
  );
}
