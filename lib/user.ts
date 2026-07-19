import { getSeedUserId } from "@/lib/db";

export function getCurrentUserId() {
  return getSeedUserId();
}
