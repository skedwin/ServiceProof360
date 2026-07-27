import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAuth } from 'src/context/AuthContext';
import { fetchBranding, readRememberedOrgCode } from 'src/lib/branding';

type FullLogoProps = {
  to?: string;
  showSubtitle?: boolean;
  showName?: boolean;
  size?: 'sm' | 'lg';
  layout?: 'inline' | 'stacked';
  orgCode?: string | null;
  overrideName?: string | null;
  overrideLogoUrl?: string | null;
};

const FullLogo = ({
  to = '/',
  showSubtitle = true,
  showName = true,
  size = 'sm',
  layout = 'inline',
  orgCode,
  overrideName,
  overrideLogoUrl,
}: FullLogoProps) => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [publicBranding, setPublicBranding] = useState<{
    name: string;
    logo_url: string | null;
  } | null>(null);

  const resolvedOrgCode =
    orgCode ||
    searchParams.get('org') ||
    readRememberedOrgCode() ||
    null;

  useEffect(() => {
    if (user?.organization || overrideName || overrideLogoUrl) {
      return;
    }
    let active = true;
    void fetchBranding(resolvedOrgCode).then((branding) => {
      if (active) {
        setPublicBranding(branding);
      }
    });
    return () => {
      active = false;
    };
  }, [user?.organization, resolvedOrgCode, overrideName, overrideLogoUrl]);

  const logoUrl =
    overrideLogoUrl ||
    user?.organization?.logo_url ||
    publicBranding?.logo_url ||
    null;
  const brandName =
    overrideName ||
    user?.organization?.name ||
    publicBranding?.name ||
    'ServiceProof360';
  const stacked = layout === 'stacked';
  const markClass = stacked
    ? 'h-16 w-16 rounded-xl'
    : size === 'lg'
      ? 'h-14 w-14 rounded-lg'
      : 'h-9 w-9 rounded-md';
  const nameClass = stacked
    ? 'text-2xl font-bold tracking-tight text-center'
    : size === 'lg'
      ? 'text-xl font-bold tracking-tight'
      : 'text-base font-bold tracking-tight';

  return (
    <Link
      to={to}
      className={
        stacked
          ? 'flex flex-col items-center gap-3 group w-full'
          : 'flex items-center gap-2.5 min-w-0 group'
      }
    >
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={`${brandName} logo`}
          className={`${markClass} object-cover border border-border shrink-0 bg-white shadow-sm`}
        />
      ) : (
        <span
          className={`${markClass} bg-primary/10 text-primary flex items-center justify-center font-bold shrink-0 ${
            stacked ? 'text-2xl' : size === 'lg' ? 'text-xl' : 'text-sm'
          }`}
        >
          {brandName.charAt(0).toUpperCase()}
        </span>
      )}
      {(showName || showSubtitle) && (
        <span className={stacked ? 'flex flex-col items-center' : 'flex flex-col items-start min-w-0'}>
          {showName && (
            <span
              className={`${nameClass} text-foreground group-hover:text-primary transition-colors ${
                stacked ? 'max-w-[280px]' : size === 'lg' ? 'max-w-[220px] truncate' : 'max-w-[140px] truncate'
              }`}
            >
              {brandName}
            </span>
          )}
          {showSubtitle && (
            <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground mt-0.5">
              ServiceProof360
            </span>
          )}
        </span>
      )}
    </Link>
  );
};

export default FullLogo;
