// ============================================================================
// next/image shim for the locally-bundled Android app build.
// ----------------------------------------------------------------------------
// The app header logo uses next/image with a static public asset (/icon-192.png,
// fixed 28×28) — no optimizer needed. In the bundled app this renders a plain
// <img> with the same attributes. (Arbitrary-value Tailwind classes are
// compiled into app.css by the same build script.)
// ============================================================================

import React from 'react';

interface ImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  width?: number | string;
  height?: number | string;
  priority?: boolean;
  fill?: boolean;
  sizes?: string;
  quality?: number;
  loader?: unknown;
}

export default function Image({ src, alt, priority, loader, fill, sizes, quality, ...rest }: ImageProps) {
  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      {...rest}
    />
  );
}
