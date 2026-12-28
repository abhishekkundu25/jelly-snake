const ARROW = "M10 3v9m-3.6-3.4L10 12.2l3.6-3.6M3.5 13v3.5h13V13", DONE = "m4.5 10.5 3.6 3.6 7.4-8";
/** The number in the picture, as a part of its shorter side, and the name beside it, as a part of the number. */
const NUMBER = 0.15, NAME = 0.27;

/** The small button that keeps what is left of a snake: its colours and the number. */
export function createSouvenir(button: HTMLElement) {
  const scene = document.getElementById("scene") as HTMLCanvasElement;
  let isWanted = false;
  const icon = (path: string) => (button.innerHTML = `<svg viewBox="0 0 20 20"><path d="${path}"/></svg>`);
  icon(ARROW);
  // A press on it is not meant for the game.
  for (const name of ["pointerdown", "pointerup", "click"]) button.addEventListener(name, (event) => event.stopPropagation());
  for (const name of ["keydown", "keyup"] as const) button.addEventListener(name, (event) => void ((event.code === "Space" || event.code === "Enter") && event.stopPropagation()));
  button.addEventListener("click", () => {
    isWanted = true;
    button.blur();
  });

  /** Phones put a picture where pictures belong only this way. Tells whether that worked. */
  async function share(file: File): Promise<boolean> {
    if (!matchMedia("(pointer: coarse)").matches || !navigator.canShare?.({ files: [file] })) return false;
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      // Whoever closes that window does not want it anywhere else either.
      return (error as Error).name === "AbortError";
    }
  }

  async function give(picture: HTMLCanvasElement, number: string): Promise<void> {
    const blob = await new Promise<Blob | null>((done) => picture.toBlob(done, "image/jpeg", 0.94));
    if (!blob) return;
    const file = new File([blob], `jelly-snake-${number}.jpg`, { type: blob.type });
    if (!(await share(file))) {
      const link = document.createElement("a"), address = URL.createObjectURL(file);
      Object.assign(link, { href: address, download: file.name }).click();
      setTimeout(() => URL.revokeObjectURL(address), 10_000);
    }
    icon(DONE);
    setTimeout(() => icon(ARROW), 1600);
  }

  return {
    /** Right after a picture was drawn, since the browser forgets it then. */
    drawn(number: string): void {
      if (!isWanted) return;
      isWanted = false;
      const { width, height } = scene, copy = Object.assign(document.createElement("canvas"), { width, height }), pen = copy.getContext("2d")!;
      const { fontFamily, color } = getComputedStyle(document.body), size = NUMBER * Math.min(width, height);
      pen.drawImage(scene, 0, 0);
      pen.font = `700 ${size}px ${fontFamily}`;
      pen.fillStyle = color;
      pen.shadowColor = getComputedStyle(document.body).getPropertyValue("--halo");
      const wide = pen.measureText(number).width;
      for (const blur of [0.3, 0.08]) {
        pen.shadowBlur = blur * size;
        pen.font = `700 ${size}px ${fontFamily}`;
        pen.fillText(number, 0.4 * size, height - 0.45 * size);
        pen.font = `650 ${NAME * size}px ${fontFamily}`;
        pen.fillText("Jelly Snake", 0.4 * size + wide + 0.2 * size, height - 0.45 * size);
      }
      void give(copy, number);
    },
  };
}
