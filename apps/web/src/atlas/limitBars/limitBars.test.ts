import { expect, it } from "vite-plus/test";

import threadDetailsUsage from "../../components/chat/ThreadDetailsUsage.tsx?raw";

it("garde les barres de limites dans le panneau de détails", () => {
  expect(threadDetailsUsage).toContain("<OptimusLimitBar percent={displayed}");
  expect(threadDetailsUsage).toMatch(/if \(member === undefined\) \{\s*return \(\s*<UsageRow/);
});
