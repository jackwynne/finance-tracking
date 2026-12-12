import { createFileRoute } from '@tanstack/react-router';

import { PortfolioExposure } from '@/features/finance/portfolio-exposure';
import { reportSearch } from '@/features/finance/report-search';

export const Route = createFileRoute('/_authenticated/exposure')({
  validateSearch: reportSearch.parse,
  component: Wealth,
});

function Wealth() {
  const { through, currency } = Route.useSearch();
  return <PortfolioExposure through={through} displayCurrency={currency} />;
}
