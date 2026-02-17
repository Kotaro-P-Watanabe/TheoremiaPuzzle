// puzzle/src/components/KnowledgePanel.tsx
import {
  useState,
  forwardRef,
  useImperativeHandle,
  useRef,
  useEffect,
  type MouseEvent,
} from "react";
import type { Fact } from "../types";
import { seedPropositions } from "../activePuzzle";

export type KnowledgePanelAPI = {
  moveSelectionUp: () => void;
  moveSelectionDown: () => void;
  toggleSelection: () => void;
  confirmSelection: () => void;
  addFacts: (facts: Fact[]) => void;
  clearSelection: () => void;
  undo: () => void;
  redo: () => void;
  reset: () => void;
  getAllFacts: () => Fact[];
  getSelectedFacts: () => Fact[];
  setSelectedByIds: (ids: Set<string>) => void;
  getItemIds: () => string[];
  findItemIdByFact: (fact: Fact) => string | null;
  replaceFact: (oldFact: Fact, newFact: Fact) => void;
};

type Item = {
  id: string;
  fact: Fact;
};

type Props = {
  onInfer?: (selected: Fact[]) => void;
  onFactsChanged?: (facts: Fact[]) => void;
  onSelectionChanged?: (selectedIds: Set<string>) => void;

  // ★ 追加：Factの表示（翻訳済みを外から渡す）
  renderFact?: (f: Fact) => { title: string; body: string };
};

function normalizeFact(f: Fact): Fact {
  if (!f.args) return f;

  if (f.kind === "geo.eqLength" && f.args.length === 4) {
    const [p, q, r, s] = f.args;
    const seg1 = [p, q].sort();
    const seg2 = [r, s].sort();
    const sorted = [seg1.join(""), seg2.join("")].sort();
    const a = sorted[0].split("");
    const b = sorted[1].split("");
    return { kind: "geo.eqLength", args: [a[0], a[1], b[0], b[1]] };
  }

  return { ...f, args: [...(f.args ?? [])] };
}

const factKey = (f: Fact) => {
  const nf = normalizeFact(f);
  return `${nf.kind}|${(nf.args ?? []).join("|")}`;
};

const MIN_REQUIRED = 1;

// seedPropositionsとseedRulesからInitial Itemsを生成
function buildInitialItems(): Item[] {
  const items: Item[] = [];

  // seedPropositionsから変換
  for (const prop of seedPropositions) {
    if (prop.kind === 'D') {
      // 定理の場合、use.<title>というfactを作成
      if (prop.title) {
        items.push({
          id: prop.id,
          fact: { kind: `use.${prop.title}`, args: [] }
        });
      }
    } else if (prop.atom) {
      // 仮定などでatomがある場合、それをfactとして使用
      items.push({
        id: prop.id,
        fact: prop.atom
      });
    }
  }

  return items;
}

const RAW_INITIAL_ITEMS: Item[] = buildInitialItems();
const INITIAL_ITEMS: Item[] = RAW_INITIAL_ITEMS.map((it) => ({
  ...it,
  fact: normalizeFact(it.fact),
}));

type KPState = {
  items: Item[];
  cursor: number;
  selectedIds: string[];
};

const KnowledgePanel = forwardRef<KnowledgePanelAPI, Props>((props, ref) => {
  const [items, setItems] = useState<Item[]>(INITIAL_ITEMS);
  const [cursor, setCursor] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());

  const listRef = useRef<HTMLElement | null>(null);
  const activeRowRef = useRef<HTMLElement | null>(null);

  const idSeq = useRef(10000);
  const past = useRef<KPState[]>([]);
  const future = useRef<KPState[]>([]);

  const snapshot = (): KPState => ({
    items,
    cursor,
    selectedIds: Array.from(selected),
  });

  const restore = (s: KPState) => {
    setItems(s.items);
    setCursor(Math.min(Math.max(0, s.cursor), Math.max(0, s.items.length - 1)));
    setSelected(new Set(s.selectedIds));
  };

  const commit = (mutate: () => void) => {
    past.current.push(snapshot());
    future.current = [];
    mutate();
  };

  const toggleAt = (i: number) => {
    setCursor(i);
    setSelected((prev) => {
      const id = items[i].id;
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const moveUp = () => setCursor((c) => (c > 0 ? c - 1 : items.length - 1));
  const moveDown = () => setCursor((c) => (c < items.length - 1 ? c + 1 : 0));
  const toggleCurrent = () => toggleAt(cursor);
  const clearSelection = () => setSelected(new Set());

  const confirm = () => {
    const facts = items.filter((it) => selected.has(it.id)).map((it) => it.fact);
    if (facts.length < MIN_REQUIRED) {
      alert(`前提を最低 ${MIN_REQUIRED} つ選んでください。`);
      return;
    }
    props.onInfer?.(facts);
    clearSelection();
  };

  const addFacts = (facts: Fact[]) => {
    if (!facts || facts.length === 0) return;
    commit(() => {
      setItems((prev) => {
        const have = new Set(prev.map((it) => factKey(it.fact)));
        const appended: Item[] = [];
        for (const f of facts) {
          const nf = normalizeFact(f);
          const k = factKey(nf);
          if (have.has(k)) continue;
          appended.push({ id: `U${++idSeq.current}`, fact: nf });
          have.add(k);
        }
        if (appended.length === 0) return prev;
        return [...prev, ...appended];
      });
    });
  };

  const undo = () => {
    if (past.current.length === 0) return;
    const cur = snapshot();
    const prev = past.current.pop()!;
    future.current.push(cur);
    restore(prev);
  };

  const redo = () => {
    if (future.current.length === 0) return;
    const cur = snapshot();
    const nxt = future.current.pop()!;
    past.current.push(cur);
    restore(nxt);
  };

  const reset = () => {
    commit(() => {
      setItems(INITIAL_ITEMS);
      setCursor(0);
      setSelected(new Set());
    });
  };

  const replaceFact = (oldFact: Fact, newFact: Fact) => {
    commit(() => {
      setItems((prev) => {
        const oldKey = factKey(oldFact);
        const newNormalized = normalizeFact(newFact);
        const newKey = factKey(newNormalized);

        // oldFactを探して削除し、newFactを追加
        const filtered = prev.filter((it) => factKey(it.fact) !== oldKey);

        // 新しいFactが既に存在するかチェック
        const exists = filtered.some((it) => factKey(it.fact) === newKey);
        if (exists) {
          return filtered; // 既に存在する場合は追加しない
        }

        // 新しいFactを追加
        return [...filtered, { id: `U${++idSeq.current}`, fact: newNormalized }];
      });
    });
  };

  useImperativeHandle(ref, () => ({
    moveSelectionUp: moveUp,
    moveSelectionDown: moveDown,
    toggleSelection: toggleCurrent,
    confirmSelection: confirm,
    addFacts,
    clearSelection,
    undo,
    redo,
    reset,
    getAllFacts: () => items.map((it) => it.fact),
    getSelectedFacts: () => items.filter((it) => selected.has(it.id)).map((it) => it.fact),
    setSelectedByIds: (ids: Set<string>) => {
      setSelected(new Set(ids));
    },
    getItemIds: () => items.map((it) => it.id),
    findItemIdByFact: (fact: Fact) => {
      const targetKey = factKey(fact);
      for (const item of items) {
        if (factKey(item.fact) === targetKey) {
          return item.id;
        }
      }
      return null;
    },
    replaceFact,
  }));

  useEffect(() => {
    props.onFactsChanged?.(items.map((it) => it.fact));
  }, [items, props]);

  useEffect(() => {
    props.onSelectionChanged?.(selected);
  }, [selected, props]);

  useEffect(() => {
    const list = listRef.current;
    const row = activeRowRef.current;
    if (!list || !row) return;

    const padding = 12;
    const listRect = list.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();

    const above = rowRect.top < listRect.top + padding;
    const below = rowRect.bottom > listRect.bottom - padding;

    if (above) {
      list.scrollTop -= (listRect.top + padding) - rowRect.top;
    } else if (below) {
      list.scrollTop += rowRect.bottom - (listRect.bottom - padding);
    }
  }, [cursor, items.length]);

  // 初期アイテムのIDセット（仮定と公理/定義の判別用）
  const initialIds = new Set(INITIAL_ITEMS.map(it => it.id));

  // カテゴリ分類関数
  const categorizeItem = (item: Item): string => {
    const kind = item.fact.kind;
    const id = item.id;

    // 推論規則は「公理/定義」
    if (kind.startsWith("use.")) {
      return "公理/定義";
    }

    // 初期アイテムで推論規則以外は「仮定」（問題文で与えられたもの）
    if (initialIds.has(id)) {
      return "仮定";
    }

    // TODO: 定理の判別（これまでのパズルで獲得したもの）
    // 現在は未実装なので常に空

    // 推論により追加されたもの（id が "U" で始まる）は「命題」
    if (id.startsWith("U")) {
      return "命題";
    }

    // それ以外は「命題」として扱う
    return "命題";
  };

  // アイテムをカテゴリごとにグループ化
  const categorizedItems = new Map<string, Item[]>();
  items.forEach((item) => {
    const category = categorizeItem(item);
    if (!categorizedItems.has(category)) {
      categorizedItems.set(category, []);
    }
    categorizedItems.get(category)!.push(item);
  });

  // カテゴリの表示順序を定義
  const categoryOrder = ["公理/定義", "仮定", "定理", "命題"];
  const sortedCategories = categoryOrder.filter(cat => categorizedItems.has(cat));

  const toggleCategory = (category: string) => {
    setCollapsedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  };

  const selectedCount = selected.size;

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: "#fff",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "16px 16px 12px",
          borderBottom: "1px solid #e5e7eb",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <h3 style={{ fontSize: 15, fontWeight: 600, color: "#1f2937" }}>Knowledge</h3>
          <span style={{ fontSize: 12, color: "#6b7280" }}>
            {selectedCount} 選択中
          </span>
        </div>
        <div style={{ fontSize: 11, color: "#6b7280", lineHeight: 1.4 }}>
          ↑↓: 移動 / Space: 選択 / Enter: 推論
        </div>
      </div>

      {/* Scrollable List */}
      <div
        ref={listRef as any}
        style={{
          flex: 1,
          listStyle: "none",
          margin: 0,
          padding: "12px 16px",
          display: "flex",
          flexDirection: "column",
          gap: 8,
          overflow: "auto",
        }}
      >
        {sortedCategories.map((category) => {
          const categoryItems = categorizedItems.get(category)!;
          const isCollapsed = collapsedCategories.has(category);
          const categoryItemCount = categoryItems.length;

          return (
            <div key={category} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {/* カテゴリヘッダー */}
              <div
                onClick={() => toggleCategory(category)}
                style={{
                  padding: "8px 12px",
                  background: "#f3f4f6",
                  borderRadius: 6,
                  cursor: "pointer",
                  userSelect: "none",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  border: "1px solid #e5e7eb",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 16, color: "#6b7280" }}>
                    {isCollapsed ? "▶" : "▼"}
                  </span>
                  <span style={{ fontWeight: 600, fontSize: 13, color: "#374151" }}>
                    {category}
                  </span>
                  <span style={{ fontSize: 11, color: "#9ca3af" }}>
                    ({categoryItemCount})
                  </span>
                </div>
              </div>

              {/* カテゴリアイテム */}
              {!isCollapsed && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingLeft: 12 }}>
                  {categoryItems.map((item) => {
                    const i = items.indexOf(item);
                    const isCursor = i === cursor;
                    const isSelected = selected.has(item.id);

                    const disp = props.renderFact
                      ? props.renderFact(item.fact)
                      : { title: `${item.fact.kind}(${(item.fact.args ?? []).join(",")})`, body: "" };

                    return (
                      <div
                        key={item.id}
                        ref={isCursor ? (activeRowRef as any) : null}
                        onClick={(e: MouseEvent<HTMLDivElement>) => {
                          e.preventDefault();
                          toggleAt(i);
                        }}
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: 8,
                          padding: "10px 12px",
                          borderRadius: 6,
                          userSelect: "none",
                          border: isCursor ? "2px solid #3b82f6" : "1px solid #e5e7eb",
                          background: isSelected ? "#dbeafe" : "#ffffff",
                          cursor: "pointer",
                          transition: "all 0.15s ease",
                        }}
                        title={disp.body || "クリックで選択/解除"}
                      >
                        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4 }}>
                          <div style={{ fontWeight: 600, fontSize: 13, lineHeight: 1.3, color: "#1f2937" }}>
                            {disp.title}
                          </div>
                          {disp.body && (
                            <div style={{ fontSize: 11, color: "#6b7280", lineHeight: 1.4 }}>
                              {disp.body}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div
        style={{
          padding: "12px 16px",
          borderTop: "1px solid #e5e7eb",
          background: "#f9fafb",
        }}
      >
        <button
          onClick={confirm}
          disabled={selectedCount < MIN_REQUIRED}
          style={{
            width: "100%",
            padding: "10px 16px",
            borderRadius: 6,
            border: "1px solid #d1d5db",
            background: selectedCount < MIN_REQUIRED ? "#f3f4f6" : "#3b82f6",
            color: selectedCount < MIN_REQUIRED ? "#9ca3af" : "#ffffff",
            cursor: selectedCount < MIN_REQUIRED ? "not-allowed" : "pointer",
            fontWeight: 600,
            fontSize: 13,
          }}
          title={
            selectedCount < MIN_REQUIRED
              ? `前提を${MIN_REQUIRED}つ以上選ぶと推論できます`
              : "推論を実行"
          }
        >
          推論を実行（Enter）
        </button>
      </div>
    </div>
  );
});

export default KnowledgePanel;
