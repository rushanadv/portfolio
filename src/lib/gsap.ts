import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export function registerScrollTrigger() {
  gsap.registerPlugin(ScrollTrigger);
}

export { gsap, ScrollTrigger };
