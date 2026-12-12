import type { ConvexQueryClient } from '@convex-dev/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { HeadContent, Outlet, Scripts, createRootRouteWithContext } from '@tanstack/react-router';
import { getAuth } from '@workos/authkit-tanstack-react-start';
import type { ConvexReactClient } from 'convex/react';
import type { ReactNode } from 'react';

import { TooltipProvider } from '@/components/ui/tooltip';

import appCssUrl from '../app.css?url';
import dmSansCssUrl from '@fontsource-variable/dm-sans/index.css?url';
import frauncesCssUrl from '@fontsource-variable/fraunces/index.css?url';

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient;
  convexClient: ConvexReactClient;
  convexQueryClient: ConvexQueryClient;
}>()({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'Koru | Personal finance',
      },
    ],
    links: [
      { rel: 'stylesheet', href: appCssUrl },
      { rel: 'stylesheet', href: dmSansCssUrl },
      { rel: 'stylesheet', href: frauncesCssUrl },
      { rel: 'icon', href: '/koru.svg' },
    ],
  }),
  component: RootComponent,
  notFoundComponent: () => <div>Not Found</div>,
  beforeLoad: async (ctx) => {
    const auth = await getAuth();

    // During SSR only (the only time serverHttpClient exists),
    // set the WorkOS auth token to make HTTP queries with.
    if (auth.user) {
      ctx.context.convexQueryClient.serverHttpClient?.setAuth(auth.accessToken);
    }

    return { user: auth.user };
  },
});

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  );
}

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <TooltipProvider>{children}</TooltipProvider>
        <Scripts />
      </body>
    </html>
  );
}
