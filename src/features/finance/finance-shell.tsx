import {
  IconBook,
  IconChevronDown,
  IconFileUpload,
  IconLoader2,
  IconLogout,
  IconMenu2,
  IconUsers,
  IconWallet,
  IconSparkles,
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
import { Toaster } from '@/components/ui/sonner';
import { financeErrorMessage } from '@/lib/finance-error';

import { api } from '../../../convex/_generated/api';
import { Brand } from './brand';

const navigation = [
  { to: '/dashboard', label: 'Overview' },
  { to: '/transactions', label: 'Transactions' },
  { to: '/spending', label: 'Spending' },
  { to: '/investments', label: 'Shares' },
  { to: '/exposure', label: 'Wealth' },
  { to: '/updates', label: 'AI updates' },
] as const;
const tools = [
  { to: '/accounts', label: 'Accounts', icon: IconWallet },
  { to: '/imports', label: 'Imports', icon: IconFileUpload },
  { to: '/counterparties', label: 'Counterparties', icon: IconUsers },
  { to: '/setup', label: 'Setup guide', icon: IconBook },
] as const;

export function FinanceShell({ userName }: { userName: string }) {
  const { signOut } = useAuth();
  const profile = useQuery(api.profiles.current);
  const ensureProfile = useMutation(api.profiles.ensureCurrent);
  const [failure, setFailure] = useState('');
  const path = useLocation({ select: (location) => location.pathname });
  const tool = tools.find((item) => item.to === path);

  useEffect(() => {
    if (profile !== undefined) void ensureProfile().catch((error) => setFailure(financeErrorMessage(error)));
  }, [profile, ensureProfile]);

  if (!profile) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f4f7fa]">
        {failure ? (
          <div role="alert" className="space-y-3 text-sm">
            <p>{failure}</p>
            <Button onClick={() => window.location.reload()}>Try again</Button>
          </div>
        ) : (
          <div role="status" className="flex items-center gap-3 text-sm text-muted-foreground">
            <IconLoader2 className="size-5 animate-spin text-primary" />
            Loading Koru...
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f7fa]">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-16 max-w-[1344px] items-center justify-between gap-5 px-4 sm:px-8 lg:h-[74px] lg:px-12">
          <Link to="/dashboard" aria-label="Koru overview" className="flex">
            <Brand />
          </Link>
          <nav aria-label="Main" className="hidden h-full items-stretch gap-6 lg:flex xl:gap-9">
            {navigation.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                className="flex items-center gap-1.5 border-b-[3px] border-transparent pt-[3px] text-sm font-medium text-muted-foreground hover:text-primary aria-[current=page]:border-primary aria-[current=page]:font-semibold aria-[current=page]:text-primary"
              >
                {to === '/updates' && <IconSparkles className="size-4" />}
                {label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2 sm:gap-4">
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary">
                <IconMenu2 className="size-5 lg:hidden" />
                <span className="lg:hidden">Menu</span>
                <span className="hidden lg:block">{tool?.label ?? 'More'}</span>
                <IconChevronDown className="hidden size-4 lg:block" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 p-2">
                {navigation.map(({ to, label }) => (
                  <DropdownMenuItem
                    key={to}
                    render={<Link to={to} />}
                    className="py-2 aria-[current=page]:text-primary lg:hidden"
                  >
                    {label}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator className="lg:hidden" />
                {tools.map(({ to, label, icon: Icon }) => (
                  <DropdownMenuItem
                    key={to}
                    render={<Link to={to} />}
                    className="gap-3 py-2 aria-[current=page]:text-primary"
                  >
                    <Icon />
                    {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Profile menu"
                className="grid size-9 place-items-center rounded-full bg-[#dfeeea] text-sm font-bold text-primary"
              >
                {userName.slice(0, 1).toUpperCase()}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 p-2">
                <p className="truncate p-2 text-sm">{userName}</p>
                <DropdownMenuSeparator />
                <DropdownMenuItem render={<Link to="/setup" />}>Currency and time zone</DropdownMenuItem>
                <DropdownMenuItem onClick={() => void signOut()}>
                  <IconLogout /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1344px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12 lg:pb-16">
        <Outlet />
      </main>
      <Toaster richColors position="top-right" />
    </div>
  );
}
