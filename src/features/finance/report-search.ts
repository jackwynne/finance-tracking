import { z } from 'zod';

export const reportSearch = z.object({
  through: z.iso.date().optional().catch(undefined),
  currency: z.enum(['AUD', 'NZD']).optional().catch(undefined),
});
