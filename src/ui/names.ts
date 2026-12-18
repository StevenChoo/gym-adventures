// Random names for new athletes in the browser. The list itself lives in the content.
import type { Sex } from '../sim/types';
import { NAMES } from '../content/names';

export function randomName(sex: Sex, not?: string): string {
  const list = NAMES[sex].filter((n) => n !== not);
  return list[Math.floor(Math.random() * list.length)];
}
