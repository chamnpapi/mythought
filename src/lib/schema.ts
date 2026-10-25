import { z } from "zod";
export const blockSchema = z.object({
  id: z.uuid(),
  type: z.enum([
    "paragraph",
    "heading",
    "quote",
    "list",
    "checklist",
    "divider",
    "link",
    "image_grid",
    "video",
  ]),
  text: z.string().max(100000).default(""),
  target: z.uuid().optional(),
  checked: z.boolean().optional(),
  mediaIds: z.array(z.uuid()).max(100).optional(),
});
export const contentSchema = z.object({
  schema_version: z.literal(1),
  blocks: z.array(blockSchema).max(200),
});
export const postInput = z.object({
  id: z.uuid(),
  revision: z.number().int().min(0),
  content: contentSchema,
  parentId: z.uuid().nullable().default(null),
  showInFeed: z.boolean().default(true),
  mediaIds: z.array(z.uuid()).max(100).default([]),
  publish: z.boolean().default(false),
});
export type Content = z.infer<typeof contentSchema>;
export type Block = z.infer<typeof blockSchema>;
export type PostInput = z.infer<typeof postInput>;
export type Media = {
  id: string;
  mime_type: string;
  bytes: number;
  width: number;
  height: number;
  duration_ms: number | null;
  has_thumbnail?: boolean;
};
export type Post = {
  id: string;
  parent_post_id: string | null;
  root_post_id: string;
  status: "draft" | "published" | "deleted";
  show_in_feed: boolean;
  content_json: Content;
  revision: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  liked: boolean;
  bookmarked: boolean;
  tags: string[];
  media: Media[];
  reply_count: number;
  branch_count: number;
};
export type Profile = {
  display_name: string;
  username: string;
  bio: string;
  theme_preference: "light" | "dark";
  created_at: string;
  avatar_media_id: string | null;
  cover_media_id: string | null;
};
export const profileSchema = z.object({
  display_name: z.string().trim().min(1).max(80),
  username: z.string().regex(/^[a-z0-9_]{1,30}$/),
  bio: z.string().max(500),
  theme_preference: z.enum(["light", "dark"]),
  avatar_media_id: z.uuid().nullable(),
  cover_media_id: z.uuid().nullable(),
});
export function searchable(content: Content) {
  return content.blocks.map((b) => b.text).join("\n");
}
export function normalizeTags(tags: string[]) {
  return [
    ...new Set(
      tags
        .map((t) => t.trim().toLowerCase().replace(/^#+/, ""))
        .filter(Boolean),
    ),
  ];
}
export function overflowCount(count: number) {
  return Math.max(0, count - 4);
}
