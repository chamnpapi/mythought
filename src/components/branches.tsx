"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ReactFlow,
  Background,
  Panel,
  useReactFlow,
  type Node,
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  GitBranch,
  ChevronRight,
  ChevronDown,
  Network,
  MessagesSquare,
  Plus,
  Minus,
  Fit,
} from "./icons";
import type { Post, Profile } from "@/lib/schema";
import { en } from "@/lib/i18n";
import { ContentView } from "./post-card";
type Mode = "tree" | "network" | "conversation";
export function BranchExplorer({
  posts,
  selected,
  onSelect,
  profile,
}: {
  posts: Post[];
  selected: string;
  onSelect: (id: string) => void;
  profile: Profile;
}) {
  const [mode, setMode] = useState<Mode>(() => {
      const value =
        typeof window === "undefined"
          ? null
          : new URLSearchParams(location.search).get("view");
      return value === "network" || value === "conversation" ? value : "tree";
    }),
    [collapsed, setCollapsed] = useState(new Set<string>());
  const children = useMemo(() => {
    const map = new Map<string, Post[]>();
    for (const p of posts) {
      const key = p.parent_post_id || "";
      map.set(key, [...(map.get(key) || []), p]);
    }
    for (const list of map.values())
      list.sort(
        (a, b) =>
          new Date(a.published_at || a.created_at).getTime() -
          new Date(b.published_at || b.created_at).getTime(),
      );
    return map;
  }, [posts]);
  const roots = posts.filter(
    (p) => !p.parent_post_id || !posts.some((x) => x.id === p.parent_post_id),
  );
  const title = (p: Post) =>
    p.status === "deleted"
      ? en.deleted
      : p.content_json.blocks.find((b) => b.text)?.text.slice(0, 70) ||
        en.untitled;
  const changeMode = (m: Mode) => {
    setMode(m);
    history.replaceState(
      null,
      "",
      `${location.pathname}?view=${m}&post=${selected}`,
    );
  };
  const select = (id: string) => {
    onSelect(id);
    history.replaceState(
      null,
      "",
      `${location.pathname}?view=${mode}&post=${id}`,
    );
  };
  function tree(p: Post, depth = 0): React.ReactNode {
    return (
      <li key={p.id}>
        <div className={`tree-node ${selected === p.id ? "selected" : ""}`}>
          <button
            className="icon-button"
            aria-label={collapsed.has(p.id) ? en.expand : en.collapse}
            disabled={!children.get(p.id)?.length}
            onClick={() =>
              setCollapsed((old) => {
                const next = new Set(old);
                if (next.has(p.id)) next.delete(p.id);
                else next.add(p.id);
                return next;
              })
            }
          >
            {collapsed.has(p.id) ? (
              <ChevronRight size={16} />
            ) : (
              <ChevronDown size={16} />
            )}
          </button>
          <button className="tree-select" onClick={() => select(p.id)}>
            <span className="node-dot" />
            {title(p)}
          </button>
          <Link href={`/post/${p.id}`} aria-label={en.viewThought}>
            ↗
          </Link>
        </div>
        {!collapsed.has(p.id) && children.get(p.id) && (
          <ul>{children.get(p.id)!.map((c) => tree(c, depth + 1))}</ul>
        )}
      </li>
    );
  }
  function conversation(p: Post, depth = 0): React.ReactNode {
    return (
      <div className="conversation-node" key={p.id}>
        <button
          className={`conversation-heading ${selected === p.id ? "selected" : ""}`}
          onClick={() => select(p.id)}
        >
          <span className="avatar small">
            {profile.display_name.slice(0, 1)}
          </span>
          <strong>{profile.display_name}</strong>
          <small>
            {new Date(p.published_at || p.created_at).toLocaleDateString()}
          </small>
        </button>
        {p.status === "deleted" ? (
          <p className="muted">{en.deleted}</p>
        ) : (
          <ContentView content={p.content_json} />
        )}
        <Link href={`/post/${p.id}`}>{en.viewThought} ↗</Link>
        {children.get(p.id) && (
          <details open={depth < 3}>
            <summary>
              {en.branches} · {children.get(p.id)!.length}
            </summary>
            {children.get(p.id)!.map((c) => conversation(c, depth + 1))}
          </details>
        )}
      </div>
    );
  }
  const graph = useMemo(() => {
    const nodes: Node[] = [],
      edges: Edge[] = [];
    let row = 0;
    const seen = new Set<string>();
    function walk(p: Post, depth: number) {
      if (seen.has(p.id)) return;
      seen.add(p.id);
      nodes.push({
        id: p.id,
        data: { label: title(p) },
        position: { x: depth * 270, y: row++ * 95 },
        selected: p.id === selected,
        style: {
          borderRadius: 14,
          borderColor: p.id === selected ? "#607b64" : "#d9e0d6",
          background: p.id === selected ? "#eaf1e7" : "#fff",
          color: "#28342c",
          width: 220,
        },
      });
      if (p.parent_post_id && posts.some((x) => x.id === p.parent_post_id))
        edges.push({
          id: `parent-${p.id}`,
          source: p.parent_post_id,
          target: p.id,
        });
      for (const b of p.content_json.blocks)
        if (
          b.type === "link" &&
          b.target &&
          posts.some((x) => x.id === b.target)
        )
          edges.push({
            id: `reference-${p.id}-${b.id}`,
            source: p.id,
            target: b.target,
            style: { strokeDasharray: "5 5", stroke: "#b08e58" },
            label: en.reference,
          });
      for (const c of children.get(p.id) || []) walk(c, depth + 1);
    }
    roots.forEach((p) => walk(p, 0));
    return { nodes, edges };
  }, [posts, selected, children, roots]);
  return (
    <section className="branch-explorer">
      <div className="segmented" role="group" aria-label={en.branches}>
        {(
          [
            ["tree", GitBranch],
            ["network", Network],
            ["conversation", MessagesSquare],
          ] as const
        ).map(([m, Icon]) => (
          <button
            key={m}
            aria-pressed={mode === m}
            className={mode === m ? "active" : ""}
            onClick={() => changeMode(m)}
          >
            <Icon size={16} />
            {en[m]}
          </button>
        ))}
      </div>
      {mode === "tree" && (
        <ul className="branch-tree">{roots.map((p) => tree(p))}</ul>
      )}
      {mode === "conversation" && (
        <div className="conversation">{roots.map((p) => conversation(p))}</div>
      )}
      {mode === "network" && (
        <div className="network-canvas">
          <ReactFlow
            nodes={graph.nodes}
            edges={graph.edges}
            onNodeClick={(_, node) => select(node.id)}
            fitView
            nodesDraggable={false}
            nodesConnectable={false}
            minZoom={0.15}
          >
            <Background />
            <GraphControls />
          </ReactFlow>
        </div>
      )}
    </section>
  );
}

function GraphControls() {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  return (
    <Panel position="bottom-left" className="graph-controls">
      <button aria-label="Zoom in" onClick={() => void zoomIn()}>
        <Plus size={18} />
      </button>
      <button aria-label="Zoom out" onClick={() => void zoomOut()}>
        <Minus size={18} />
      </button>
      <button aria-label="Fit view" onClick={() => void fitView()}>
        <Fit size={18} />
      </button>
    </Panel>
  );
}
