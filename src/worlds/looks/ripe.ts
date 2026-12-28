/** Which hues (OKLCH, in degrees, below 0 for what lies before red) a real fruit can have. Nobody wants to eat a blue pear. */
const RIPE: Readonly<Record<string, readonly (readonly [from: number, to: number])[]>> = {
  cherry: [[-20, 36]], strawberry: [[2, 36]], raspberry: [[-78, 26]], apple: [[-18, 48], [98, 152]], pear: [[-2, 32], [72, 148]], plum: [[-85, 40], [55, 148]], grape: [[-96, 0], [84, 152]],
  blueberry: [[238, 302]], blueberries: [[238, 302]], orange: [[30, 78]], lemon: [[84, 138]], half: [[-25, 152]], star: [[72, 136]], mango: [[0, 92]], pineapple: [[68, 108]], kiwi: [[112, 152]],
  muscat: [[84, 152]], mikan: [[14, 78]], yuzu: [[70, 116]], persimmon: [[14, 62]], plumhalf: [[-85, 92]],
  dragonfruit: [[-40, 20]], fig: [[-80, -8]], pomegranate: [[-12, 34]], peach: [[-15, 78]], passionfruit: [[-80, -20]],
};

/** Whether a fruit of this kind looks ripe in a juice of this hue. Sweets may have any. */
export const isRipe = (kind: string, hue: number): boolean => RIPE[kind]?.some(([from, to]) => ((((hue - from) % 360) + 360) % 360) <= to - from) ?? true;
