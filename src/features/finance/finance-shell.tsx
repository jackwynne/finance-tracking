import {
  IconAdjustmentsHorizontal,
  IconArrowsExchange,
  IconBook,
  IconChartDonut,
  IconChartLine,
  IconSelector,
  IconFileUpload,
  IconLayoutDashboard,
  IconLoader2,
  IconLogout,
  IconMenu2,
  IconPresentationAnalytics,
  IconSparkles,
  IconUsers,
  IconWallet,
} from '@tabler/icons-react';
import { Link, Outlet, useLocation } from '@tanstack/react-router';
import { useAuth } from '@workos/authkit-tanstack-react-start/client';
import { useMutation, useQuery } from 'convex/react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Toaster } from '@/components/ui/sonner';
import { financeErrorMessage } from '@/lib/finance-error';

import { api } from '../../../convex/_generated/api';
import { Brand } from './brand';

const reports = [
  { to: '/dashboard', label: 'Overview', icon: IconLayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: IconArrowsExchange },
  { to: '/spending', label: 'Spending', icon: IconChartDonut },
  { to: '/investments', label: 'Shares', icon: IconChartLine },
  { to: '/exposure', label: 'Wealth', icon: IconPresentationAnalytics },
] as const;
const tools = [
  { to: '/updates', label: 'AI updates', icon: IconSparkles },
  { to: '/accounts', label: 'Accounts', icon: IconWallet },
  { to: '/imports', label: 'Imports', icon: IconFileUpload },
  { to: '/counterparties', label: 'Counterparties', icon: IconUsers },
  { to: '/setup', label: 'Setup guide', icon: IconBook },
] as const;

function Navigation({ close }: { close?: () => void }) {
  return (
    <nav aria-label="Main" className="route-list">
      {[reports, tools].map((group) => (
        <div key={group[0].to}>
          {group.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} onClick={close} activeOptions={{ includeSearch: false }}>
              <Icon aria-hidden="true" size={20} stroke={1.65} />
              {label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}

function ProfileMenu({ userName, currency }: { userName: string; currency: string }) {
  const { signOut } = useAuth();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="Profile menu" className="profile-menu">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#eadaba] text-sm font-bold text-[#224437]">
          {userName.slice(0, 1).toUpperCase()}
        </span>
        <span className="hidden min-w-0 text-left xl:grid">
          <span className="truncate text-sm font-medium">{userName.split('@')[0]}</span>
          <span className="text-xs text-[#c3d3c4]">{currency} reporting</span>
        </span>
        <IconSelector className="ml-auto hidden size-4 shrink-0 xl:block" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64 p-2">
        <p className="truncate p-2 text-sm font-medium">{userName}</p>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link to="/setup" />}>
          <IconAdjustmentsHorizontal />
          Currency and time zone
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => void signOut()}>
          <IconLogout />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function FinanceShell({ userName }: { userName: string }) {
  const profile = useQuery(api.profiles.current);
  const ensureProfile = useMutation(api.profiles.ensureCurrent);
  const [failure, setFailure] = useState('');
  const [open, setOpen] = useState(false);
  const path = useLocation({ select: (location) => location.pathname });

  useEffect(() => {
    if (profile !== undefined) void ensureProfile().catch((error) => setFailure(financeErrorMessage(error)));
  }, [profile, ensureProfile]);

  useEffect(() => {
    setOpen(false);
    const page = [...reports, ...tools].find((item) => item.to === path);
    if (page) document.title = page.label + ' · Koru';
  }, [path]);

  if (!profile) {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="grid justify-items-center gap-6">
          <Brand />
          {failure ? (
            <div role="alert" className="space-y-3 text-sm">
              <p>{failure}</p>
              <Button onClick={() => window.location.reload()}>Try again</Button>
            </div>
          ) : (
            <div role="status" className="flex items-center gap-3 text-sm text-muted-foreground">
              <IconLoader2 className="size-5 animate-spin text-primary" />
              Opening your accounts…
            </div>
          )}
        </div>
      </div>
    );
  }
  const menu = <ProfileMenu userName={userName} currency={profile.baseCurrency} />;
  return (
    <div className="workspace">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:p-3"
        href="#content"
      >
        Skip to content
      </a>
      <aside className="koru-rail hidden xl:flex">
        <Link to="/dashboard" aria-label="Koru overview" className="rail-brand">
          <Brand />
        </Link>
        <Navigation />
        <div className="rail-view" />
        {menu}
      </aside>
      <header className="koru-mast sticky top-0 z-30 flex h-16 items-center justify-between gap-3 px-4 sm:px-8 xl:hidden">
        <Link to="/dashboard" aria-label="Koru overview">
          <Brand />
        </Link>
        <nav aria-label="Reports" className="hidden items-center gap-5 text-sm font-medium lg:flex">
          {reports.map(({ to, label }) => (
            <Link
              to={to}
              key={to}
              activeOptions={{ includeSearch: false }}
              className="py-3 aria-[current=page]:text-primary aria-[current=page]:underline aria-[current=page]:underline-offset-8"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-4">
          {menu}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger className="flex items-center gap-1.5 py-2 text-sm font-semibold">
              <IconMenu2 className="size-5" />
              Menu
            </SheetTrigger>
            <SheetContent className="koru-rail overflow-y-auto border-0" side="left">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <div className="rail-brand">
                <Brand />
              </div>
              <Navigation close={() => setOpen(false)} />
              <div className="rail-view" />
            </SheetContent>
          </Sheet>
        </div>
      </header>
      <main id="content" className="workspace-main" tabIndex={-1}>
        <Outlet />
      </main>
      <Toaster richColors position="bottom-right" closeButton />
    </div>
  );
}
