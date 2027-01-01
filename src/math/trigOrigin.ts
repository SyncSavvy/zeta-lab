import type { TrigPointerSource } from "./trigonometryLab";

export function supportsUniversalOrigin(source: TrigPointerSource) {
  return source === "continuous_dynamics" || source === "discrete_dynamics" ||
    source === "orbital_system" || source === "arithmetic_layers";
}
