import "server-only";
import { cache } from "react";

// One timestamp per request keeps streamed markup and the first client render in sync.
export const requestTime = cache(Date.now);
