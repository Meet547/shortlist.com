// VantaUI Tessel Button, adapted to Shortlist’s CSS.
import * as React from "react"

const cn = (...classes: (string | undefined)[]) => classes.filter(Boolean).join(" ")

/** Pixel art on a grid of rows: `#` is a lit pixel, anything else is empty. */
type TesselButtonGlyph = readonly string[]

/** A one-pixel chevron on a 7 × 7 grid. */
const TESSEL_CHEVRON: TesselButtonGlyph = [
  ".......",
  "..#....",
  "...#...",
  "....#..",
  "...#...",
  "..#....",
  ".......",
]

interface TesselButtonOwnProps {
  /** Button label. */
  children?: React.ReactNode
  /** Pixel grid drawn on both sides of the label. */
  glyph?: TesselButtonGlyph
  className?: string
  /** Classes for both pixel glyphs. */
  glyphClassName?: string
}

type TesselButtonAsButton = TesselButtonOwnProps &
  Omit<React.ComponentPropsWithoutRef<"button">, keyof TesselButtonOwnProps> & {
    href?: undefined
  }

type TesselButtonAsLink = TesselButtonOwnProps &
  Omit<React.ComponentPropsWithoutRef<"a">, keyof TesselButtonOwnProps> & {
    href: string
  }

type TesselButtonProps = TesselButtonAsButton | TesselButtonAsLink

function PixelGlyph({
  grid,
  className,
}: {
  grid: TesselButtonGlyph
  className?: string
}) {
  const cells = React.useMemo(() => {
    const lit: [number, number][] = []
    grid.forEach((row, y) =>
      [...row].forEach((cell, x) => {
        if (cell === "#") lit.push([x, y])
      }),
    )
    return lit
  }, [grid])

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${grid[0]?.length ?? 0} ${grid.length}`}
      shapeRendering="crispEdges"
      className={cn("tessel-glyph", className)}
    >
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />
      ))}
    </svg>
  )
}

/**
 * A dark action button with a pixel chevron. On hover or keyboard focus the chevron
 * slides out past the right edge, the label follows a beat later, and a fresh chevron
 * slides in from the left edge to sit ahead of it. The button clips both.
 */
const TesselButton = React.forwardRef<
  HTMLButtonElement | HTMLAnchorElement,
  TesselButtonProps
>(
  (
    {
      children = "Get started",
      glyph = TESSEL_CHEVRON,
      className,
      glyphClassName,
      ...props
    },
    ref,
  ) => {
    const classes = cn(
      "tessel-button", className,
    )

    const content = (
      <>
        <PixelGlyph
          grid={glyph}
          className={cn(
            "tessel-glyph-in", glyphClassName,
          )}
        />
        <span
          className="tessel-label"
        >
          {children}
        </span>
        <PixelGlyph
          grid={glyph}
          className={cn(
            "tessel-glyph-out", glyphClassName,
          )}
        />
      </>
    )

    if (props.href !== undefined) {
      const linkProps = props as TesselButtonAsLink
      return (
        <a
          ref={ref as React.Ref<HTMLAnchorElement>}
          data-slot="tessel-button"
          className={classes}
          {...linkProps}
        >
          {content}
        </a>
      )
    }

    const { type = "button", ...buttonProps } = props as TesselButtonAsButton
    return (
      <button
        ref={ref as React.Ref<HTMLButtonElement>}
        data-slot="tessel-button"
        type={type}
        className={classes}
        {...buttonProps}
      >
        {content}
      </button>
    )
  },
)

TesselButton.displayName = "TesselButton"

export { TesselButton, TESSEL_CHEVRON }
export type { TesselButtonProps, TesselButtonGlyph }
