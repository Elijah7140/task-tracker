import { Schema } from "effect";

/** A color in `#rrggbb` form. */
export const HexColor = Schema.String.check(Schema.isPattern(/^#[0-9A-Fa-f]{6}$/));

/**
 * The chosen urgency colors (§6.3, §6.5): Approaching (yellow), Imminent (orange) and
 * Overdue (red). Null keeps the theme's color for that level.
 */
export const UrgencyColors = Schema.Struct({
  approaching: Schema.NullOr(HexColor),
  imminent: Schema.NullOr(HexColor),
  overdue: Schema.NullOr(HexColor),
});
