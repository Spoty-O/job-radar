import { z } from 'zod';

/**
 * There is no official API documentation. Field names were checked against live responses of
 * /pc/v6/jobs and /pc/v4/jobdetails on 2026-12-09; they differ from the community OpenAPI file.
 * Only the fields we use are described; zod drops the rest.
 */
export const searchResponseSchema = z.object({
  // Absent when nothing was found. Items are validated one by one in normalize.ts.
  ergebnisliste: z.array(z.unknown()).default([]),
  maxErgebnisse: z.number(),
});

export const searchItemSchema = z.object({
  referenznummer: z.string().min(1),
  stellenangebotsTitel: z.string().trim().min(1),
  firma: z.string().nullish(),
  stellenlokationen: z
    .array(z.object({ adresse: z.object({ ort: z.string().nullish() }).nullish() }))
    .nullish(),
  datumErsteVeroeffentlichung: z.iso.date().nullish(),
});

export const jobDetailsSchema = z.object({
  stellenangebotsBeschreibung: z.string().nullish(),
});
