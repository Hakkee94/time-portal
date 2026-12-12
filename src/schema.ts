import { z } from 'zod'

// Keep citations outside the model's prose and store a stable locale pair per thought.
const text = z
  .string()
  .trim()
  .min(1)
  .refine((v) => !/^(?:todo|tbd|placeholder|lorem ipsum)$/i.test(v))
const id = text.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
export const localizedSchema = z.object({ ru: text, en: text })
export const sourceSchema = z.object({ url: z.url({ protocol: /^https?$/ }), label: text })
const claim = sourceSchema.extend({ text: localizedSchema })
const year = z
  .number()
  .int()
  .min(-9999)
  .max(2100)
  .refine((y) => y !== 0, 'No year zero in civil chronology')
export const journeySchema = z.object({
  year,
  title: localizedSchema,
  summary: localizedSchema,
  facts: z.array(claim).min(1),
  daily: localizedSchema,
  place: localizedSchema,
  historicalName: localizedSchema.optional(),
  sources: z.array(sourceSchema).min(1),
  events: z.array(claim.extend({ scope: z.enum(['city', 'country', 'world']) })).optional(),
  prices: z.array(sourceSchema.extend({ item: localizedSchema, amount: localizedSchema })).optional(),
  artQuery: text.optional(),
})
export const citySchema = z.object({
  slug: id,
  name: localizedSchema,
  country: localizedSchema,
  summary: localizedSchema,
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  region: z.enum(['europe', 'asia', 'africa', 'north', 'south', 'oceania']).optional(),
  journeys: z.array(journeySchema).min(1),
})
export const groupSchema = z.object({ cities: z.array(citySchema).min(1) })
const localImage = text.regex(/^\/art\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.(?:webp|avif|jpg|jpeg|png)$/)
const itemSchema = z.object({
  id: text,
  city: id,
  years: z.array(year),
  title: localizedSchema,
  date: text,
  artist: text,
  license: text,
  licenseUrl: z.httpUrl().optional(),
  source: text,
  url: z.httpUrl(),
  path: localImage,
  thumb: localImage.optional(),
  kind: z.enum(['photo', 'art', 'map']),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  description: localizedSchema.optional(),
  attribution: text.optional(),
})
export const artSchema = z.object({
  items: z.array(itemSchema).min(1),
  comparisons: z
    .array(z.object({ city: id, year, before: text, after: text, aligned: z.boolean() }))
    .default([]),
})
export type City = z.infer<typeof citySchema>
export type Journey = z.infer<typeof journeySchema>
export type Source = z.infer<typeof sourceSchema>
export type Art =
  z.infer<typeof itemSchema> | (Omit<z.infer<typeof itemSchema>, 'kind'> & { kind: 'plate' })
export type Gallery = z.infer<typeof artSchema>
export type Lang = keyof z.infer<typeof localizedSchema>
export type Region = NonNullable<City['region']>
export type Museum = { cities: City[]; gallery: Gallery }
