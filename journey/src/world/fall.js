import { smoothstep } from "three/tsl";
/** smoothstep the other way: 1 up to `none`, 0 from `gone` on. (WGSL wants its edges in order.) */
export const fall = (gone, none, x) => smoothstep(none, gone, x).oneMinus();
