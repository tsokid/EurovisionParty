// The editorial layer of a data page (spec §5): archive-{year},
// country-{iso} and hub-{year} share this schema. In effect every field is
// optional: an empty intro and no blocks render nothing. The intro renders
// under the hero, the image as the hero image, the blocks before the related
// links; metaDescription replaces the page's templated description, and
// heroTitle / heroLede the page's templated H1 and lede (spec §11: H1 and
// lede per page). Empty or absent: the page keeps its own.
import type { z } from 'zod';
import { blocks, group, image, multiline, optional, richText, text } from '../fields.ts';
import { metaDescription } from './common.ts';

export const editorialSchema = group({
  heroTitle: optional(text({
    label: 'Hero title (H1)',
    help: 'Replaces the automatic page heading. Leave empty to keep it.',
    required: false,
    softMaxLength: 70,
  })),
  heroLede: optional(multiline({
    label: 'Hero line',
    help: 'Replaces the automatic line under the heading. Leave empty to keep it.',
    required: false,
    softMaxLength: 220,
  })),
  intro: richText({ label: 'Intro', help: 'Shown under the page heading. Leave empty for none.', required: false }),
  image: optional(image({ label: 'Hero image', help: 'Shown near the top of the page and loaded first' })),
  blocks: blocks({ label: 'Blocks', help: 'Shown after the data tables, before the related links' }),
  metaDescription: optional(metaDescription({
    help: 'Replaces the automatic search-result snippet; about 160 characters at most',
  })),
});

export type EditorialContent = z.infer<typeof editorialSchema>;
