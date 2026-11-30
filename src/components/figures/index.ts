/** Each layer's two figures: what was built there and what was researched there. */
import type { LayerId } from "../../lib/data";
import AiBuilt from "./AiBuilt.astro";
import AiResearched from "./AiResearched.astro";
import DataBuilt from "./DataBuilt.astro";
import DataResearched from "./DataResearched.astro";
import HardwareBuilt from "./HardwareBuilt.astro";
import HardwareResearched from "./HardwareResearched.astro";
import NetworkBuilt from "./NetworkBuilt.astro";
import NetworkResearched from "./NetworkResearched.astro";
import PlatformBuilt from "./PlatformBuilt.astro";
import PlatformResearched from "./PlatformResearched.astro";
import ProductBuilt from "./ProductBuilt.astro";
import ProductResearched from "./ProductResearched.astro";

type Component = typeof ProductBuilt;

export const figures: Record<LayerId, { built: Component; researched: Component }> = {
  product: { built: ProductBuilt, researched: ProductResearched },
  ai: { built: AiBuilt, researched: AiResearched },
  data: { built: DataBuilt, researched: DataResearched },
  platform: { built: PlatformBuilt, researched: PlatformResearched },
  network: { built: NetworkBuilt, researched: NetworkResearched },
  hardware: { built: HardwareBuilt, researched: HardwareResearched },
};
