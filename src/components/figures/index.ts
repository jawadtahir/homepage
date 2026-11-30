/** Each layer's two story figures, in the order the stories are told. */
import type { LayerId } from "../../lib/data";
import AiFailover from "./AiFailover.astro";
import AiRag from "./AiRag.astro";
import DataPgval from "./DataPgval.astro";
import DataRequeue from "./DataRequeue.astro";
import HardwareGpu from "./HardwareGpu.astro";
import HardwareScheduling from "./HardwareScheduling.astro";
import NetworkFaults from "./NetworkFaults.astro";
import NetworkMesh from "./NetworkMesh.astro";
import PlatformChallenger from "./PlatformChallenger.astro";
import PlatformHa from "./PlatformHa.astro";
import ProductPta from "./ProductPta.astro";
import ProductShip from "./ProductShip.astro";

type Component = typeof ProductShip;

export const figures: Record<LayerId, [Component, Component]> = {
  product: [ProductShip, ProductPta],
  ai: [AiRag, AiFailover],
  data: [DataPgval, DataRequeue],
  platform: [PlatformHa, PlatformChallenger],
  network: [NetworkFaults, NetworkMesh],
  hardware: [HardwareGpu, HardwareScheduling],
};
