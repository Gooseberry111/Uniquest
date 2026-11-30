import { getImage } from '@/lib/images'
import { cn } from '@/lib/utils'

export interface ResponsiveImageProps {
  group: string
  name: string
  alt: string
  /** The `sizes` attribute: how wide the image renders at each breakpoint. */
  sizes: string
  className?: string
  imgClassName?: string
  /** Eager-load above-the-fold images (e.g. the hero). */
  priority?: boolean
}

/**
 * Serves AVIF, then WebP, then JPEG (PNG for transparent images) at several widths, so each device
 * downloads the smallest image that looks sharp. Renders nothing when the
 * image has not been generated, so callers can show a designed fallback.
 */
export function ResponsiveImage({
  group,
  name,
  alt,
  sizes,
  className,
  imgClassName,
  priority = false,
}: ResponsiveImageProps) {
  const entry = getImage(group, name)
  if (!entry) return null
  const base = `/images/${group}/${name}`
  const srcSet = (ext: string) => entry.widths.map((w) => `${base}-${w}.${ext} ${w}w`).join(', ')
  const largest = entry.widths[entry.widths.length - 1]
  const fallback = entry.alpha ? 'png' : 'jpg'

  return (
    <picture className={className}>
      <source type="image/avif" srcSet={srcSet('avif')} sizes={sizes} />
      <source type="image/webp" srcSet={srcSet('webp')} sizes={sizes} />
      <img
        src={`${base}-${largest}.${fallback}`}
        srcSet={srcSet(fallback)}
        sizes={sizes}
        alt={alt}
        width={largest}
        height={entry.aspect ? Math.round((largest ?? 0) / entry.aspect) : undefined}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        className={cn('size-full object-cover', imgClassName)}
      />
    </picture>
  )
}
