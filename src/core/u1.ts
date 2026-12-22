/** Facts about the Snapmaker U1, each with the place it comes from. */
export const U1 = {
  /** lava/printer.cfg in Snapmaker/u1-klipper: [extruder*] max_temp */
  maxHeadTemp: 300,
  /** lava/printer.cfg: [extruder*] min_extrude_temp */
  minExtrudeTemp: 170,
  /** lava/printer.cfg: [stepper_x] and [stepper_y] position_min / position_max */
  travel: { x: [0, 271], y: [0, 335] },
  /** lava/printer.cfg: [stepper_z] position_max, rounded down */
  maxZ: 270,
  /** Four heads, numbered 0-3 in G-code and 1-4 on the screen */
  heads: 4,
} as const;

/** The empty head used as the brush: T3 in G-code, head 4 on the printer. */
export const BRUSH_HEAD = 3;

export const BLOCK_START = "; HEATBRUSH BLOCK START";
export const BLOCK_END = "; HEATBRUSH BLOCK END";

/** Part names the firmware reads back as they are, in any alphabet. Quotes and signs with a meaning in G-code are left out. */
export const OBJECT_NAME = /^[^\s\p{C};="'`\\#*]{1,200}$/u;
