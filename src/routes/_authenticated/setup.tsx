import {
  IconArrowUpRight,
  IconCalendarCheck,
  IconChartLine,
  IconChevronDown,
  IconFileImport,
  IconMail,
  IconSparkles,
  IconWorld,
  IconSettings,
} from '@tabler/icons-react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useMutation, useQuery } from 'convex/react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { NativeSelect, PageHeading } from '@/features/finance/finance-ui';
import { Illustration } from '@/features/finance/illustration';

import { api } from '../../../convex/_generated/api';

export const Route = createFileRoute('/_authenticated/setup')({ component: SetupPage });

function SetupPage() {
  const profile = useQuery(api.profiles.current);
  const readiness = useQuery(api.setup.readiness);
  const savePreferences = useMutation(api.setup.preferences);
  const [currency, setCurrency] = useState<'NZD' | 'AUD' | null>(null);
  const [timezone, setTimezone] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await savePreferences({
        currency: currency ?? (profile?.baseCurrency === 'AUD' ? 'AUD' : 'NZD'),
        timezone: timezone ?? profile?.timezone ?? 'Pacific/Auckland',
      });
      toast.success('Reporting preferences saved.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save preferences.');
    } finally {
      setSaving(false);
    }
  }

  const changed =
    (currency !== null && currency !== profile?.baseCurrency) || (timezone !== null && timezone !== profile?.timezone);
  return (
    <>
      <PageHeading
        title="Setup guide"
        description="Set your reporting preferences and find the next step for each account."
      />
      <section
        aria-labelledby="report-settings"
        className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-[#d7dfcb] bg-[#e8eddf] p-5 sm:p-7"
      >
        <div>
          <h2 id="report-settings" className="flex items-center gap-2 font-heading text-2xl tracking-tight">
            <IconSettings className="size-5" /> Reporting preferences
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">Account balances keep their original currencies.</p>
        </div>
        <div className="flex flex-wrap items-end gap-3 *:max-sm:w-full">
          <label className="grid gap-2 text-sm">
            Reporting currency
            <NativeSelect
              value={currency ?? profile?.baseCurrency ?? 'NZD'}
              onChange={(event) => setCurrency(event.target.value === 'AUD' ? 'AUD' : 'NZD')}
            >
              <option value="NZD">NZD · New Zealand</option>
              <option value="AUD">AUD · Australia</option>
            </NativeSelect>
          </label>
          <label className="grid gap-2 text-sm">
            Time zone
            <NativeSelect
              value={timezone ?? profile?.timezone ?? 'Pacific/Auckland'}
              onChange={(event) => setTimezone(event.target.value)}
            >
              <option value="Pacific/Auckland">New Zealand</option>
              <option value="Australia/Melbourne">Melbourne / Sydney</option>
              <option value="Australia/Brisbane">Brisbane</option>
              <option value="Australia/Perth">Perth</option>
            </NativeSelect>
          </label>
          <Button disabled={saving || !profile || !changed} onClick={() => void save()}>
            {saving ? 'Saving…' : 'Save preferences'}
          </Button>
        </div>
      </section>
      <div className="mt-7 grid items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(320px,1fr)]">
        <section>
          <h2 className="mb-4 font-heading text-2xl tracking-tight">Working with your records</h2>
          <Card className="divide-y gap-0 py-0">
            <Guide title="Import a bank statement" icon={IconFileImport} to="/imports" action="Import files" startOpen>
              <p>
                Download a separate OFX or supported Excel export for each ANZ or CommBank account. Keep NZD and AUD
                accounts separate. Match each file to an account and check for duplicates before committing.
              </p>
              <p>
                If an import fails, keep the original and the error message. If a statement has no closing balance,
                record one in Accounts. Include earlier months to compare your spending over time.
              </p>
            </Guide>
            <Guide
              title="Track shares, retirement and debt"
              icon={IconChartLine}
              to="/investments"
              action="Add holdings"
            >
              <p>
                Use a statement date, units and a price or total value. Keep the account and fund identifiers
                consistent. Check whether the statement already includes activity on that date.
              </p>
              <p>
                Record KiwiSaver and super in Wealth under Assets and rates. When switching funds, use the switch
                statement to close the old holding at zero units and record the new holding separately. An agent can
                prepare both changes in one proposal.
              </p>
              <p>
                Bank balances already count towards wealth. For property, other assets or debts, record your share and a
                dated value.
              </p>
            </Guide>
            <Guide title="Prepare an update with an agent" icon={IconSparkles} to="/updates" action="Prepare an update">
              <p>
                Copy instructions for an account and give them to your agent with the source record. Paste the returned
                JSON and compare amounts and dates with existing transactions.
              </p>
              <p>
                For holdings or corrections, export a review bundle containing only the records you want to share. Check
                the preview before applying. Later edits and linked bank records can prevent undo.
              </p>
            </Guide>
            <Guide
              title="Check fund breakdowns and exchange rates"
              icon={IconWorld}
              to="/exposure"
              action="Open Wealth"
            >
              <p>
                Use dated fund disclosures for countries, industries and asset classes. Keep the source and mark targets
                or incomplete data as estimates. Separate country and industry totals cannot tell you which industries
                are held in each country.
              </p>
              <p>
                Refresh NZD and AUD rates in Spending or enter sourced daily rates in Wealth. Koru can use a preceding
                rate up to seven calendar days old. Check missing conversions and stale prices before relying on a
                total.
              </p>
            </Guide>
            <Guide
              title="Record a purchase from an email"
              icon={IconMail}
              to="/updates"
              action="Review purchase evidence"
            >
              <p>
                Give your agent a copy of the email as text, a PDF or an image. Use only the account, fund, date, units,
                currency and trade reference shown in the email.
              </p>
              <p>
                Check the statement cutoff in Wealth. Identical purchases can be separate trades or two records of one
                trade. Reconcile against a newer statement to catch fees, sales and reinvestments.
              </p>
            </Guide>
            <Guide title="Review the month" icon={IconCalendarCheck} to="/dashboard" action="Check your overview">
              <ol className="list-decimal space-y-2 pl-5">
                <li>Refresh ANZ or import statements for each bank account.</li>
                <li>Check categories and send exceptions to your agent.</li>
                <li>Reconcile purchases with your investment statements.</li>
                <li>Update balances, prices and fund breakdowns.</li>
                <li>Check statement coverage and exchange rates in Spending and Wealth.</li>
              </ol>
            </Guide>
          </Card>
        </section>
        <aside className="space-y-5">
          <h2 className="font-heading text-2xl tracking-tight">Connections</h2>
          <Card className="gap-0">
            <CardContent>
              <div className="flex items-center gap-4">
                <Illustration name="letter" className="w-[88px] shrink-0" />
                <p className="text-sm leading-relaxed">You can import files and review agent proposals at any time.</p>
              </div>
              {[
                {
                  label: 'ChatGPT',
                  ready: readiness?.mcpConfigured,
                  description: 'Authorise your Koru profile in ChatGPT. Apply and undo each need your approval.',
                  href: 'https://developers.openai.com/plugins/deploy/connect-chatgpt',
                },
                {
                  label: 'ANZ via Akahu',
                  ready: readiness?.akahuConfigured,
                  description:
                    'Use official ANZ consent for account information only. Confirm eligibility and approve in goMoney. Keep using files for CommBank.',
                  href: 'https://developers.akahu.nz/docs/personal-apps',
                },
              ].map((service) => (
                <div key={service.label} className="mt-5 border-t pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-semibold">{service.label}</h3>
                    <span
                      className={
                        service.ready ? 'text-xs font-medium text-primary' : 'text-xs font-medium text-muted-foreground'
                      }
                    >
                      {service.ready === undefined
                        ? 'Checking…'
                        : service.ready
                          ? 'Server configured'
                          : 'Setup required'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{service.description}</p>
                  <a
                    href={service.href}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                  >
                    {service.label} instructions <IconArrowUpRight className="size-4" />
                  </a>
                </div>
              ))}
              <Link
                to="/updates"
                search={{ section: 'connections' }}
                className="mt-5 flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-[#103e31]"
              >
                Manage connections <IconArrowUpRight className="size-4" />
              </Link>
            </CardContent>
          </Card>
          <details className="rounded-xl border px-4 py-3 text-sm leading-relaxed [overflow-wrap:anywhere]">
            <summary className="font-medium">Developer settings</summary>

            <div className="mt-3 space-y-2">
              <p>
                Set secrets in the Convex deployment, not browser variables. Akahu needs AKAHU_APP_TOKEN,
                AKAHU_USER_TOKEN and AKAHU_OWNER_TOKEN_IDENTIFIER from your existing profile. Configure
                MCP_AUTHORIZATION_SERVER_URL as the AuthKit HTTPS origin without a trailing slash and MCP_RESOURCE_URL
                as the exact HTTPS Convex site endpoint ending in /mcp. Set MCP_CLIENT_ID to the public WorkOS Connect
                client ID. Use the existing WorkOS users, that resource audience and the koru.read, koru.propose and
                optional koru.apply scopes.
              </p>
              <p>
                README.md has the exact configuration and plugin command. Enable connections in AI updates after server
                setup. Disconnect Akahu in Koru to stop its jobs, and revoke the bank consent or token separately in
                Akahu or ANZ. Deploy backend changes to the intended development environment first.
              </p>
              <p>
                Run the repository test, lint and build checks. Provider fixture tests do not prove a live ANZ
                connection, and MCP transport tests do not prove authorization in your ChatGPT account. Keep CommBank
                exports until a separate Australian provider is selected.
              </p>
            </div>
          </details>
        </aside>
      </div>
    </>
  );
}

function Guide({
  title,
  icon: Icon,
  to,
  action,
  children,
  startOpen,
}: {
  title: string;
  icon: typeof IconMail;
  to: '/imports' | '/investments' | '/updates' | '/exposure' | '/dashboard';
  action: string;
  children: ReactNode;
  startOpen?: boolean;
}) {
  return (
    <details className="group" open={startOpen}>
      <summary className="flex list-none items-center gap-3 px-4 py-4 font-medium hover:bg-muted/50 sm:px-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-primary group-open:bg-primary group-open:text-white">
          <Icon className="size-[19px]" />
        </span>
        {title}
        <IconChevronDown className="ml-auto size-4 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 px-5 pb-5 text-sm leading-6 text-muted-foreground sm:pl-[68px]">
        {children}
        <Link to={to} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
          {action}
          <IconArrowUpRight className="size-4" />
        </Link>
      </div>
    </details>
  );
}
