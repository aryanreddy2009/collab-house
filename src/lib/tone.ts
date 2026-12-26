/** Picks one of six finishes for people without a photo. The same name always gets the same one. */
export const tone = (name: string) => `tone-${[...name].reduce((n, c) => (n * 31 + c.codePointAt(0)!) >>> 0, 7) % 6}`;
