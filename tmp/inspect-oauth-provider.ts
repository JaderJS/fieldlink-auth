cat > /tmp/inspect-oauth-provider.ts <<'TS'
import {
  readdirSync,
  readFileSync,
  statSync,
} from "node:fs";

import { join } from "node:path";

const root = "node_modules/@better-auth/oauth-provider";

const terms = [
  "verifyOAuthQueryParams",
  "ba_param",
];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);

    if (statSync(path).isDirectory()) {
      return walk(path);
    }

    return /\.(js|mjs|cjs|ts)$/.test(name)
      ? [path]
      : [];
  });
}

for (const file of walk(root)) {
  const source = readFileSync(file, "utf8");

  for (const term of terms) {
    let position = 0;

    while ((position = source.indexOf(term, position)) !== -1) {
      console.log(`\n========== ${file} | ${term} ==========`);

      console.log(
        source.slice(
          Math.max(0, position - 1000),
          Math.min(source.length, position + 2500),
        ),
      );

      position += term.length;
    }
  }
}
TS
