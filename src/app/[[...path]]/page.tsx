import { redirect, notFound } from "next/navigation";
import { assertOwner, HttpError } from "@/lib/auth";
import { profile } from "@/lib/posts";
import { config } from "@/lib/config";
import { Workspace } from "@/components/workspace";
import { Login } from "@/components/login";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  const { path = [] } = await params;
  const route = path[0] || "home";
  if (route === "login") return <Login />;
  if (
    ![
      "home",
      "post",
      "branches",
      "explore",
      "bookmarks",
      "profile",
      "drafts",
      "settings",
    ].includes(route)
  )
    notFound();
  let owner: string;
  try {
    owner = await assertOwner();
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) redirect("/login");
    throw e;
  }
  return (
    <Workspace
      key={`${route}/${path[1] || ""}`}
      initialProfile={await profile(owner)}
      route={route}
      id={path[1]}
      maxMedia={config().maxMedia}
    />
  );
}
