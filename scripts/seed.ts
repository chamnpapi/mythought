import nextEnv from "@next/env";
import { randomUUID } from "node:crypto";
nextEnv.loadEnvConfig(process.cwd());
const { migrate } = await import("../src/lib/db");
const { savePost, interaction, setTags } = await import("../src/lib/posts");
await migrate();
const owner = process.env.OWNER_ID!;
const { database } = await import("../src/lib/db");
if (
  (await (await database()).query("SELECT 1 FROM public.posts LIMIT 1")).length
) {
  console.log("Seed skipped: database already contains thoughts.");
  process.exit(0);
}
async function thought(
  text: string,
  parentId: string | null = null,
  showInFeed = true,
) {
  return savePost(owner, {
    id: randomUUID(),
    revision: 0,
    content: {
      schema_version: 1,
      blocks: [{ id: randomUUID(), type: "paragraph", text }],
    },
    parentId,
    showInFeed,
    mediaIds: [],
    publish: true,
  });
}
const root = await thought(
  "Maybe a good life is made of things we almost forget to notice.\n\nA quiet cup of coffee. The light on the wall at 4pm. A conversation that stays with you a little longer than expected.",
);
const branch = await thought(
  "What if paying attention is a practice? Not something to get better at, but something to return to.",
  root.id,
  false,
);
await thought(
  "Start small: write down one ordinary thing each evening.",
  branch.id,
  false,
);
await thought(
  "A little reminder to myself: you can begin again without making a big announcement.",
);
await thought(
  "Things I want more of this season:\n\nLong walks without a destination. Books with folded corners. Time to follow an idea just because it feels interesting.",
);
await interaction(owner, root.id, "bookmark", true);
await setTags(owner, root.id, ["small moments", "thoughts"]);
await interaction(owner, root.id, "like", true);
console.log("Seeded clearly fictional development thoughts.");
process.exit(0);
