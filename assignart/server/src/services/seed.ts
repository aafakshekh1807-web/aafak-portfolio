import type { Db } from '../db/index.ts';
import { chargeRules, pricingRules, services } from '../db/schema.ts';

/**
 * First-run catalogue. The rates are SAMPLES (is_sample = true): they are labelled on the public site and
 * are never charged in production. Saving a service in the dashboard clears the flag.
 */
const CATALOG = [
  { slug: 'assignment', name: 'Assignment', category: 'Written work', rate: 1000, min: 5, mode: 'per_page', description: 'Subject assignments written and presented to your brief, with headings, diagrams and a cover page where needed.' },
  { slug: 'homework', name: 'Homework', category: 'Written work', rate: 800, min: 3, mode: 'per_page', description: 'Day-to-day homework when the pile gets too tall. Send photos of the questions and tell us the format.' },
  { slug: 'practical-file', name: 'Practical file', category: 'Files', rate: 1500, min: 10, mode: 'per_page', description: 'Lab and practical files with aim, apparatus, procedure, observations and labelled diagrams.' },
  { slug: 'project-file', name: 'Project file', category: 'Files', rate: 2000, min: 10, mode: 'per_page', description: 'Complete project files with index, sections, visuals and binding, laid out to your school or college format.' },
  { slug: 'project-report', name: 'Project report', category: 'Reports', rate: 2500, min: 15, mode: 'per_page', description: 'Structured reports with contents, chapters, tables and references, typed and formatted to your guidelines.' },
  { slug: 'other', name: 'Something else', category: 'Custom', rate: 0, min: 1, mode: 'quotation', description: 'Charts, models, presentations or anything that does not fit above. Describe it and we will send a quotation.' },
] as const;

export async function seedCatalog(db: Db) {
  await db.transaction(async (tx) => {
    const existing = await tx.select({ id: services.id }).from(services).limit(1);
    if (existing.length > 0) return;
    for (const [i, s] of CATALOG.entries()) {
      const [row] = await tx.insert(services).values({ slug: s.slug, name: s.name, category: s.category, description: s.description, sortOrder: i }).returning();
      await tx.insert(pricingRules).values({ serviceId: row!.id, mode: s.mode, ratePaise: s.rate, minPages: s.min, isSample: s.mode === 'per_page' });
      if (s.mode === 'quotation') continue;
      const serviceId = row!.id;
      await tx.insert(chargeRules).values([
        { serviceId, kind: 'complexity', label: 'Detailed diagrams on most pages', amountType: 'percent', amount: 2000, optional: true },
        { serviceId, kind: 'additional', label: 'Spiral binding', amountType: 'flat', amount: 5000, optional: true },
        { serviceId, kind: 'urgent', label: 'Needed within 24 hours', amountType: 'percent', amount: 5000, withinHours: 24 },
        { serviceId, kind: 'urgent', label: 'Needed within 48 hours', amountType: 'percent', amount: 2500, withinHours: 48 },
        { serviceId, kind: 'material', label: 'Sheets and materials', amountType: 'per_page', amount: 200 },
      ]);
    }
  });
}
