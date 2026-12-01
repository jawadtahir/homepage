/** Each layer's story figures, in the order the stories are told (see `stack` in site.yaml). */
import type { LayerId } from "../../lib/data";
import AiRag from "./AiRag.astro";
import DataPgval from "./DataPgval.astro";
import HardwareHa from "./HardwareHa.astro";
import NetworkFaults from "./NetworkFaults.astro";
import PlatformChallenger from "./PlatformChallenger.astro";
import PlatformPta from "./PlatformPta.astro";
import ProductShip from "./ProductShip.astro";

type Component = typeof ProductShip;

export const figures: Record<LayerId, Component[]> = {
  product: [ProductShip],
  ai: [AiRag],
  data: [DataPgval],
  platform: [PlatformChallenger, PlatformPta],
  network: [NetworkFaults],
  hardware: [HardwareHa],
};
