import { customAlphabet } from "nanoid";

// No 0/O/1/I — avoids "is that a zero or an O" support questions on a
// customer-facing order number.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const part1 = customAlphabet(ALPHABET, 8);
const part2 = customAlphabet(ALPHABET, 4);

/** e.g. SSM-MQDT77Z7-8DTQ — matches the brief's example format exactly. */
export function generateOrderNumber(): string {
  return `SSM-${part1()}-${part2()}`;
}
