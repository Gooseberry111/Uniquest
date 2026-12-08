import { z } from 'zod'

/**
 * Zod, set up for the site's Content Security Policy: without `jitless` it probes
 * `new Function` once, which a strict policy reports as a violation. Import z from
 * here, never from 'zod' directly.
 */
z.config({ jitless: true })

export { z }
