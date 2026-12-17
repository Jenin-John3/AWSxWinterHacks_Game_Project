import cedar from "@cedar-policy/cedar-wasm/nodejs";
import { readFileSync } from "node:fs";
import { referee } from "./referee.js";
export const { engine, room, authorize, act } = referee(
  cedar,
  readFileSync(new URL("./referee.cedar", import.meta.url), "utf8"),
);
