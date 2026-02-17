// puzzle/src/components/CanvasPanel.tsx
import React, { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { Application, Container, Graphics, Text, Point } from "pixi.js";

export type CanvasAPI = {
  addNode: (args: AddNodeArgs) => void;
  removeNode: (id: NodeId) => void;
  clearAll: () => void;
  getSnapshot: () => CanvasSnapshot;
  loadSnapshot: (snap: CanvasSnapshot) => void;
  panBy: (dx: number, dy: number) => void;
  zoomAtStagePoint: (stageX: number, stageY: number, factor: number) => void;
  getWorld: () => Container | null;
  getNodeViews: () => Map<NodeId, NodeView>;
  getScreenSize: () => { width: number; height: number };
  autoLayout: () => void;
  _updateSelection?: (nodeIds: Set<NodeId>) => void; // Internal: update selection visual state
};

type NodeAttr = "A" | "H" | "D" | "R" | "C" | "AS" | "CT";
type NodeId = string;

export type AddNodeArgs = {
  id: NodeId;
  attr: NodeAttr;
  title?: string;
  body: string;
  premises?: NodeId[]; // エッジは from:premise -> to:id
  reverseEdges?: NodeId[]; // 逆向きエッジ: from:id -> to:reverseEdge（矛盾から仮定へ）
  x?: number;
  y?: number;
};

type NodeView = {
  id: NodeId;
  attr: NodeAttr;
  container: Container;
  hit: Graphics;
  width: number;
  height: number;
  headerH: number;
};

type NodeModel = {
  id: NodeId;
  attr: NodeAttr;
  title?: string;
  body: string;
  premises: NodeId[];
  reverseEdges: NodeId[]; // 逆向きエッジ
  x: number;
  y: number;
};

export type CanvasSnapshot = {
  nodes: NodeModel[];
};

type Props = {
  onNodeClick?: (nodeId: string) => void;
  selectedNodeIds?: Set<string>;
};

const CanvasPanel = forwardRef<CanvasAPI, Props>(function CanvasPanel(props, ref) {
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<CanvasAPI | null>(null);
  const [zoom, setZoom] = React.useState(100);
  const onNodeClickRef = useRef(props.onNodeClick);

  // propsが更新されたらrefも更新
  React.useEffect(() => {
    onNodeClickRef.current = props.onNodeClick;
  }, [props.onNodeClick]);

  // selectedNodeIdsが変更されたら選択状態を更新
  React.useEffect(() => {
    if (props.selectedNodeIds && apiRef.current) {
      // PixiJS内部のselectedNodesを更新してノードの見た目を変更
      const api = apiRef.current as any;
      if (api._updateSelection) {
        api._updateSelection(props.selectedNodeIds);
      }
    }
  }, [props.selectedNodeIds]);

  useImperativeHandle(ref, () => ({
    addNode: (args) => apiRef.current?.addNode(args),
    removeNode: (id) => apiRef.current?.removeNode(id),
    clearAll: () => apiRef.current?.clearAll(),
    getSnapshot: () => apiRef.current!.getSnapshot(),
    loadSnapshot: (snap) => apiRef.current?.loadSnapshot(snap),
    panBy: (dx, dy) => apiRef.current?.panBy(dx, dy),
    zoomAtStagePoint: (sx, sy, f) => apiRef.current?.zoomAtStagePoint(sx, sy, f),
    getWorld: () => apiRef.current?.getWorld() ?? null,
    getNodeViews: () => apiRef.current?.getNodeViews() ?? new Map(),
    getScreenSize: () => apiRef.current?.getScreenSize() ?? { width: 0, height: 0 },
    autoLayout: () => apiRef.current?.autoLayout(),
  }));

  useEffect(() => {
    const app = new Application();
    let mounted = true;
    let inited = false;

    let canvasEl: HTMLCanvasElement | null = null;
    let wheelHandler: ((ev: WheelEvent) => void) | null = null;
    let windowPointerUpHandler: ((ev: PointerEvent) => void) | null = null;

    (async () => {
      const host = hostRef.current;
      const hostRect = host?.getBoundingClientRect();
      const initWidth = hostRect?.width || 1200;
      const initHeight = hostRect?.height || 800;

      try {
        await app.init({
          width: initWidth,
          height: initHeight,
          backgroundColor: 0xf8f9fa, // ライトグレー背景
          antialias: true,
          resolution: window.devicePixelRatio || 1,
          resizeTo: host || undefined,
        });
      } catch {}
      if (!mounted) {
        try { (app as any).ticker?.stop?.(); } catch {}
        try { (app as any).renderer?.destroy?.(); } catch {}
        return;
      }

      inited = true;
      canvasEl = app.canvas;

      if (host) {
        host.querySelectorAll("canvas").forEach((c) => { if (c !== canvasEl) c.remove(); });
        // キャンバスのCSSスタイルを設定
        if (canvasEl) {
          canvasEl.style.width = '100%';
          canvasEl.style.height = '100%';
          canvasEl.style.display = 'block';
        }
        host.appendChild(canvasEl);
      }

      // ===== ルート階層 =====
      app.stage.eventMode = "static";
      app.stage.hitArea = app.screen;

      const panHit = new Graphics()
        .rect(0, 0, app.screen.width, app.screen.height)
        .fill({ color: 0x000000, alpha: 0.000001 });
      panHit.eventMode = "static";
      panHit.cursor = "grab";
      app.stage.addChildAt(panHit, 0);

      const world = new Container();
      world.sortableChildren = true;
      world.eventMode = "passive"; // イベントは伝播するが、world自体は処理しない
      app.stage.addChild(world);

      // ===== グリッド背景 =====
      const gridLayer = new Container();
      gridLayer.zIndex = 0;
      world.addChild(gridLayer);

      const drawGrid = () => {
        gridLayer.removeChildren();
        const gridGraphics = new Graphics();
        const gridSize = 50;
        const dotSize = 2;
        const dotColor = 0xdee2e6;

        for (let x = -2000; x <= 2000; x += gridSize) {
          for (let y = -2000; y <= 2000; y += gridSize) {
            gridGraphics.circle(x, y, dotSize).fill({ color: dotColor });
          }
        }
        gridLayer.addChild(gridGraphics);
      };
      drawGrid();

      const edgeLayer = new Container();
      const nodeLayer = new Container();
      edgeLayer.zIndex = 1;
      nodeLayer.zIndex = 5;
      world.addChild(edgeLayer, nodeLayer);

      // ====== ズーム（wheel） ======
      const MIN_SCALE = 0.1;
      const MAX_SCALE = 10;
      const onWheel = (ev: WheelEvent) => {
        ev.preventDefault();
        const delta = Math.sign(ev.deltaY);
        const factor = delta > 0 ? 1 / 1.1 : 1.1;

        const oldScale = world.scale.x;
        const newScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, oldScale * factor));
        if (newScale === oldScale) return;

        const pt = app.renderer.events.pointer.global;
        const before = world.toLocal(pt);
        world.scale.set(newScale);
        const after = world.toLocal(pt);
        world.position.x += (after.x - before.x) * world.scale.x;
        world.position.y += (after.y - before.y) * world.scale.y;

        // ズームレベルを更新
        setZoom(Math.round(newScale * 100));
      };
      canvasEl!.addEventListener("wheel", onWheel, { passive: false });
      wheelHandler = onWheel;

      // ====== パン（空白ドラッグ） ======
      let isPanning = false;
      const panStart = new Point();

      const movePan = (e: any) => {
        if (!isPanning) return;
        const dx = e.global.x - panStart.x;
        const dy = e.global.y - panStart.y;
        world.position.x += dx;
        world.position.y += dy;
        panStart.copyFrom(e.global);
      };

      const startPan = (e: any) => {
        // 左ボタン(0)のみでパン（中ボタンは削除）
        if (e.button !== 0) return;

        // panHit自身がターゲットの場合のみパンを開始（ノードクリックは無視）
        if (e.target !== panHit) return;

        isPanning = true;
        panStart.copyFrom(e.global);
        panHit.cursor = "grabbing";
        // パン開始時にmoveイベントを登録
        app.stage.on("globalpointermove", movePan);
      };

      const endPan = () => {
        if (!isPanning) return;
        isPanning = false;
        panHit.cursor = "grab";
        // パン終了時にmoveイベントを削除
        app.stage.off("globalpointermove", movePan);
      };

      panHit.on("pointerdown", startPan);
      panHit.on("pointerup", endPan);
      panHit.on("pointerupoutside", endPan);
      app.stage.on("pointerup", endPan);
      app.stage.on("pointerupoutside", endPan);
      window.addEventListener("pointerup", endPan);
      windowPointerUpHandler = endPan;

      const resizePanHit = () => {
        panHit
          .clear()
          .rect(0, 0, app.screen.width, app.screen.height)
          .fill({ color: 0x000000, alpha: 0.000001 });
      };
      resizePanHit();

      // ===== 描画ユーティリティ =====
      // モダンなカラーパレット
      const HEADER_COLOR: Record<NodeAttr, number> = {
        A: 0x8b5cf6,  // 紫（公理）
        H: 0x3b82f6,  // 青（仮定）
        D: 0x10b981,  // 緑（定理）
        R: 0xf59e0b,  // 黄（結果）
        C: 0xef4444,  // 赤（結論）
        AS: 0xa855f7, // 紫（背理法の仮定）
        CT: 0xdc2626, // 濃い赤（矛盾）
      };
      const NODE_BG_COLOR: Record<NodeAttr, number> = {
        A: 0xede9fe,  // 薄紫
        H: 0xdbeafe,  // 薄青
        D: 0xd1fae5,  // 薄緑
        R: 0xfef3c7,  // 薄黄
        C: 0xfee2e2,  // 薄赤
        AS: 0xf3e8ff, // 薄紫（背理法の仮定）
        CT: 0xfca5a5, // 薄い赤（矛盾）
      };
      const NODE_SHADOW_COLOR = 0x000000;  // 影
      const TEXT_COLOR = 0x1f2937;         // ダークテキスト

      function makeDraggableWithTap(
        panel: Container,
        hit: Graphics,
        nodeId: NodeId,
        onMoveExtra?: () => void
      ) {
        const DRAG_THRESHOLD = 4;
        let dragging = false;
        let moved = false;
        const offset = new Point();
        const downGlobal = new Point();

        hit.eventMode = "static";
        hit.cursor = "grab";

        const onMove = (e: any) => {
          if (!dragging) return;
          if (!moved && Math.hypot(e.global.x - downGlobal.x, e.global.y - downGlobal.y) > DRAG_THRESHOLD) {
            moved = true;
          }
          const p = panel.parent!.toLocal(e.global);
          panel.position.set(p.x + offset.x, p.y + offset.y);
          onMoveExtra?.();
        };

        hit.on("pointerdown", (e: any) => {
          // ノード上のクリックはパンに伝播させない
          e.stopPropagation();

          // 左ボタンのみ処理
          if (e.button !== 0) return;

          dragging = true;
          moved = false;
          hit.alpha = 0.9;
          hit.cursor = "grabbing";
          downGlobal.copyFrom(e.global);
          const p = panel.parent!.toLocal(e.global);
          offset.set(panel.x - p.x, panel.y - p.y);
          app.stage.on("globalpointermove", onMove);
          panel.zIndex = 100;
          draggingNodes.add(nodeId);
          // ドラッグ開始時に速度をリセット
          const vel = velocities.get(nodeId);
          if (vel) {
            vel.vx = 0;
            vel.vy = 0;
          }
        });

        const finish = (e: any) => {
          e.stopPropagation();
          if (!dragging) return;

          // ドラッグしなかった（moved=false）場合はクリックとして扱う
          if (!moved) {
            if (onNodeClickRef.current) {
              onNodeClickRef.current(nodeId);
            }
          }

          dragging = false;
          hit.alpha = 1;
          hit.cursor = "grab";
          app.stage.off("globalpointermove", onMove);
          panel.zIndex = 5;
          draggingNodes.delete(nodeId);
        };

        hit.on("pointerup", finish);
        hit.on("pointerupoutside", finish);
      }

      const MIN_NODE_W = 200;
      const PADDING = 24;

      // 内部レジストリ
      const nodes = new Map<NodeId, NodeView>();
      const models = new Map<NodeId, NodeModel>();

      const edges: {
        from: NodeId;
        to: NodeId;
        g: Graphics;
        reverse?: boolean;
      }[] = [];

      // 物理シミュレーション用のデータ
      const velocities = new Map<NodeId, { vx: number; vy: number }>();
      const draggingNodes = new Set<NodeId>();

      // 選択状態
      const selectedNodes = new Set<NodeId>();

      function bottomCenterOf(n: NodeView) {
        return new Point(n.container.x + n.width / 2, n.container.y + n.height + 5);
      }

      function topCenterOf(n: NodeView) {
        return new Point(n.container.x + n.width / 2, n.container.y - 5);
      }

      function addEdge(from: NodeId, to: NodeId, reverse = false) {
        const src = nodes.get(from);
        const dst = nodes.get(to);
        if (!src || !dst) return;
        // ★ 同一(from,to)の重複エッジは張らない
        if (edges.some((e) => e.from === from && e.to === to)) return;

        const g = new Graphics();
        g.zIndex = 1;
        edgeLayer.addChild(g);
        const e = { from, to, g, reverse };
        edges.push(e);

        redrawEdge(e);
      }

      function redrawEdge(e: (typeof edges)[0]) {
        const a = nodes.get(e.from);
        const b = nodes.get(e.to);
        if (!a || !b) return;

        const p1 = e.reverse ? topCenterOf(a) : bottomCenterOf(a);
        const p2 = e.reverse ? bottomCenterOf(b) : topCenterOf(b);

        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const verticalOffset = Math.max(80, distance * 0.4);
        const cp1x = p1.x;
        const cp1y = e.reverse ? p1.y - verticalOffset : p1.y + verticalOffset;
        const cp2x = p2.x;
        const cp2y = e.reverse ? p2.y + verticalOffset : p2.y - verticalOffset;

        const lineColor = e.reverse ? 0xdc2626 : 0x64748b;

        e.g.clear();
        e.g.moveTo(p1.x, p1.y);
        e.g.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
        e.g.stroke({ color: lineColor, alpha: 0.6, width: 2 });

        // 矢印
        const mt = 0.03;
        const mt2 = mt * mt;
        const t2 = (1 - mt) * (1 - mt);
        const tdx = 3 * mt2 * (cp1x - p1.x) + 6 * mt * (1 - mt) * (cp2x - cp1x) + 3 * t2 * (p2.x - cp2x);
        const tdy = 3 * mt2 * (cp1y - p1.y) + 6 * mt * (1 - mt) * (cp2y - cp1y) + 3 * t2 * (p2.y - cp2y);
        const endAngle = Math.atan2(tdy, tdx);
        const arrowSize = 12;
        const ax1 = p2.x - arrowSize * Math.cos(endAngle - Math.PI / 6);
        const ay1 = p2.y - arrowSize * Math.sin(endAngle - Math.PI / 6);
        const ax2 = p2.x - arrowSize * Math.cos(endAngle + Math.PI / 6);
        const ay2 = p2.y - arrowSize * Math.sin(endAngle + Math.PI / 6);
        e.g.moveTo(ax1, ay1);
        e.g.lineTo(p2.x, p2.y);
        e.g.lineTo(ax2, ay2);
        e.g.closePath();
        e.g.fill({ color: lineColor, alpha: 0.85 });
      }

      function updateEdgesFor(nodeId: NodeId) {
        edges.forEach((e) => {
          if (e.from === nodeId || e.to === nodeId) redrawEdge(e);
        });
      }

      function createNode(args: AddNodeArgs): NodeView {
        const { id, attr, title, body, x = 0, y = 0 } = args;

        const container = new Container();
        container.position.set(x, y);
        container.zIndex = 5;

        // タイトルテキスト（まず幅計測用に作成）
        const mainTextValue = title ? title : String(id);

        const mainText = new Text({
          text: mainTextValue,
          style: {
            fontFamily: "system-ui, -apple-system, Segoe UI, Roboto",
            fontSize: 24,
            fontWeight: "600",
            fill: TEXT_COLOR,
            wordWrap: false,
            lineHeight: 31,
          },
        });

        // ボディテキスト（KnowledgePanelと同じ方式で常に表示）
        let bodyText: Text | null = null;
        if (body && body.trim()) {
          bodyText = new Text({
            text: body,
            style: {
              fontFamily: "system-ui, -apple-system, Segoe UI, Roboto",
              fontSize: 20,
              fill: 0x6b7280,
              wordWrap: false,
              lineHeight: 28,
            },
          });
        }

        // 幅を計算
        const maxTextWidth = Math.max(
          mainText.width,
          bodyText ? bodyText.width : 0
        );
        const NODE_W = Math.max(MIN_NODE_W, maxTextWidth + PADDING);

        // テキストの位置を設定
        mainText.position.set(12, 12);
        mainText.eventMode = "none";

        if (bodyText) {
          bodyText.position.set(12, mainText.y + mainText.height + 8);
          bodyText.eventMode = "none";
        }

        const totalTextHeight = mainText.height + (bodyText ? bodyText.height + 8 : 0);
        const CARD_H = Math.max(80, totalTextHeight + 24);
        const RADIUS = 8;

        // 影
        const shadow = new Graphics();
        shadow.roundRect(3, 3, NODE_W, CARD_H, RADIUS);
        shadow.fill({ color: NODE_SHADOW_COLOR, alpha: 0.1 });

        // 背景（色付きカード）
        const bg = new Graphics();
        bg.roundRect(0, 0, NODE_W, CARD_H, RADIUS);
        bg.fill({ color: NODE_BG_COLOR[attr] });

        // 選択状態に応じて境界線を変更
        const isSelected = selectedNodes.has(id);
        if (isSelected) {
          bg.stroke({ width: 4, color: 0x3b82f6, alpha: 1.0 });
        } else {
          bg.stroke({ width: 2, color: HEADER_COLOR[attr], alpha: 0.6 });
        }

        // ヒットエリア
        const hit = new Graphics();
        hit.roundRect(0, 0, NODE_W, CARD_H, RADIUS);
        hit.fill({ color: 0x000000, alpha: 0.0001 });
        hit.eventMode = "static";

        if (bodyText) {
          container.addChild(shadow, bg, mainText, bodyText, hit);
        } else {
          container.addChild(shadow, bg, mainText, hit);
        }
        nodeLayer.addChild(container);

        // 速度を初期化
        velocities.set(id, { vx: 0, vy: 0 });

        makeDraggableWithTap(container, hit, id, () => {
          updateEdgesFor(id);
          const m = models.get(id);
          if (m) { m.x = container.x; m.y = container.y; }
        });

        return { id, attr, container, hit, width: NODE_W, height: CARD_H, headerH: 0 };
      }

      function updateNodeSelection(nodeId: NodeId) {
        const nodeView = nodes.get(nodeId);
        if (!nodeView) return;

        const isSelected = selectedNodes.has(nodeId);
        const attr = nodeView.attr;

        // 背景を再描画
        const bg = nodeView.container.getChildAt(1) as Graphics;
        bg.clear();
        bg.roundRect(0, 0, nodeView.width, nodeView.height, 8);
        bg.fill({ color: NODE_BG_COLOR[attr] });

        if (isSelected) {
          bg.stroke({ width: 4, color: 0x3b82f6, alpha: 1.0 });
        } else {
          bg.stroke({ width: 2, color: HEADER_COLOR[attr], alpha: 0.6 });
        }
      }

      function addNode(args: AddNodeArgs) {
        const { id, premises = [], reverseEdges = [] } = args;

        // 既存ノードなら「足りないエッジだけ追加」して終わる
        if (nodes.has(id)) {
          const m = models.get(id)!;
          const have = new Set(m.premises);
          const haveReverse = new Set(m.reverseEdges);
          let added = false;
          for (const pid of premises) {
            if (!have.has(pid)) {
              m.premises.push(pid);
              addEdge(pid, id);
              added = true;
            }
          }
          for (const rid of reverseEdges) {
            if (!haveReverse.has(rid)) {
              m.reverseEdges.push(rid);
              addEdge(id, rid, true); // 逆向きエッジ
              added = true;
            }
          }
          if (added) updateEdgesFor(id);
          return;
        }

        // 新規ノード
        if (args.x == null) args.x = 120 + nodes.size * 30;
        if (args.y == null) args.y = 120 + nodes.size * 20;

        const node = createNode(args);
        nodes.set(id, node);
        models.set(id, {
          id,
          attr: args.attr,
          title: args.title,
          body: args.body,
          premises: premises.slice(),
          reverseEdges: reverseEdges.slice(),
          x: node.container.x,
          y: node.container.y,
        });

        for (const pid of premises) addEdge(pid, id);
        for (const rid of reverseEdges) addEdge(id, rid, true); // 逆向きエッジ
        world.sortChildren();
      }

      function removeNode(id: NodeId) {
        const v = nodes.get(id);
        if (!v) return;
        for (let i = edges.length - 1; i >= 0; i--) {
          const e = edges[i];
          if (e.from === id || e.to === id) {
            e.g.destroy({ children: true });
            edgeLayer.removeChild(e.g);
            edges.splice(i, 1);
          }
        }
        v.container.destroy({ children: true });
        nodeLayer.removeChild(v.container);
        nodes.delete(id);
        models.delete(id);
        velocities.delete(id);
        draggingNodes.delete(id);
      }

      function clearAll() {
        edges.splice(0).forEach((e) => e.g.destroy({ children: true }));
        edgeLayer.removeChildren();

        nodes.forEach((n) => n.container.destroy({ children: true }));
        nodeLayer.removeChildren();
        nodes.clear();
        models.clear();
        velocities.clear();
        draggingNodes.clear();
      }

      function getSnapshot(): CanvasSnapshot {
        return {
          nodes: Array.from(models.values()).map((m) => ({
            ...m,
            premises: m.premises.slice(),
            reverseEdges: m.reverseEdges.slice(),
          })),
        };
      }

      function loadSnapshot(snap: CanvasSnapshot) {
        clearAll();
        // 1) ノード作成
        for (const m of snap.nodes) {
          const v = createNode({
            id: m.id,
            attr: m.attr,
            title: m.title,
            body: m.body,
            x: m.x,
            y: m.y,
          });
          nodes.set(m.id, v);
          models.set(m.id, {
            ...m,
            premises: m.premises.slice(),
            reverseEdges: (m.reverseEdges || []).slice(),
          });
        }
        // 2) エッジ
        for (const m of snap.nodes) {
          for (const pid of m.premises) addEdge(pid, m.id);
          for (const rid of (m.reverseEdges || [])) addEdge(m.id, rid, true);
        }
        world.sortChildren();
      }

      function autoLayout() {
        if (nodes.size === 0) return;

        // ── Step 1: 各ノードのレイヤーを計算（前提 → 結論 方向）
        const levels = new Map<NodeId, number>();
        const calculateLevel = (nodeId: NodeId): number => {
          if (levels.has(nodeId)) return levels.get(nodeId)!;
          const model = models.get(nodeId);
          if (!model || model.premises.length === 0) { levels.set(nodeId, 0); return 0; }
          let max = -1;
          for (const p of model.premises) max = Math.max(max, calculateLevel(p));
          const lv = max + 1;
          levels.set(nodeId, lv);
          return lv;
        };
        for (const id of nodes.keys()) calculateLevel(id);

        // ── Step 2: レイヤーごとにグループ化
        const nodesByLevel = new Map<number, NodeId[]>();
        for (const [id, lv] of levels.entries()) {
          if (!nodesByLevel.has(lv)) nodesByLevel.set(lv, []);
          nodesByLevel.get(lv)!.push(id);
        }
        const allLevels = Array.from(nodesByLevel.keys()).sort((a, b) => a - b);

        // ── Step 3: 親→子マップ（エッジ方向: 前提 → 派生）
        const childrenOf = new Map<NodeId, NodeId[]>();
        for (const id of nodes.keys()) childrenOf.set(id, []);
        for (const [id, model] of models.entries()) {
          for (const p of model.premises) {
            if (childrenOf.has(p)) childrenOf.get(p)!.push(id);
          }
        }

        // ── Step 4: Sugiyamaバリセンター法で各レイヤー内の順序を最適化
        // 各ノードのレイヤー内インデックス（0-origin）を管理
        const orderIdx = new Map<NodeId, number>();
        for (const [, lvNodes] of nodesByLevel.entries()) {
          lvNodes.forEach((id, i) => orderIdx.set(id, i));
        }

        // 上下スイープを複数回繰り返す
        for (let iter = 0; iter < 24; iter++) {
          const topDown = iter % 2 === 0;
          const sweep = topDown ? allLevels.slice(1) : allLevels.slice(0, -1).reverse();

          for (const lv of sweep) {
            const lvNodes = nodesByLevel.get(lv)!;

            // 各ノードのバリセンター（隣接レイヤー内での接続先の平均インデックス）を計算
            const bary = new Map<NodeId, number>();
            for (const id of lvNodes) {
              const model = models.get(id);
              let neighbors: NodeId[];
              if (topDown) {
                // 親レイヤー (lv-1) の前提ノードに基づいて並べる
                neighbors = (model?.premises ?? []).filter(p => levels.get(p) === lv - 1);
              } else {
                // 子レイヤー (lv+1) の派生ノードに基づいて並べる
                neighbors = (childrenOf.get(id) ?? []).filter(c => levels.get(c) === lv + 1);
              }
              if (neighbors.length > 0) {
                const avg = neighbors.reduce((s, n) => s + (orderIdx.get(n) ?? 0), 0) / neighbors.length;
                bary.set(id, avg);
              } else {
                bary.set(id, orderIdx.get(id) ?? 0);
              }
            }

            // バリセンター順にソートしてインデックスを更新
            const sorted = lvNodes.slice().sort((a, b) => (bary.get(a) ?? 0) - (bary.get(b) ?? 0));
            nodesByLevel.set(lv, sorted);
            sorted.forEach((id, i) => orderIdx.set(id, i));
          }
        }

        // ── Step 5: 最終順序に基づいてX座標を計算（各レイヤーを中央揃え）
        const LEVEL_HEIGHT = 250;
        const MIN_NODE_SPACING = 80;
        const START_Y = 120;
        const positions = new Map<NodeId, { x: number; y: number }>();

        for (const lv of allLevels) {
          const lvNodes = nodesByLevel.get(lv)!;
          const y = START_Y + lv * LEVEL_HEIGHT;

          let currentX = 0;
          for (const id of lvNodes) {
            const nv = nodes.get(id);
            if (nv) {
              positions.set(id, { x: currentX, y });
              currentX += nv.width + MIN_NODE_SPACING;
            }
          }

          // 中央揃え
          const totalWidth = currentX - MIN_NODE_SPACING;
          const offsetX = -totalWidth / 2;
          for (const id of lvNodes) {
            const pos = positions.get(id);
            if (pos) pos.x += offsetX;
          }
        }

        // ── Step 6: 位置を適用してエッジを再描画
        for (const [id, pos] of positions.entries()) {
          const nv = nodes.get(id);
          const model = models.get(id);
          if (nv && model) {
            nv.container.x = pos.x;
            nv.container.y = pos.y;
            model.x = pos.x;
            model.y = pos.y;
          }
        }
        for (const edge of edges) redrawEdge(edge);
      }

      // 物理シミュレーション
      let REPULSION_MULTIPLIER = 0.0001; // 反発力の倍率（調整可能）
      const BASE_REPULSION_STRENGTH = 5000; // 基本反発力
      const DAMPING = 0.88; // 減衰係数（速度を減らす）
      const MARGIN = 30; // ノード周りのマージン（この範囲内でも反発）

      // 矩形の重なり面積を計算
      function calculateOverlapArea(
        x1: number, y1: number, w1: number, h1: number,
        x2: number, y2: number, w2: number, h2: number
      ): number {
        // マージンを含めた拡張矩形
        const ax1 = x1 - MARGIN;
        const ay1 = y1 - MARGIN;
        const ax2 = x1 + w1 + MARGIN;
        const ay2 = y1 + h1 + MARGIN;

        const bx1 = x2 - MARGIN;
        const by1 = y2 - MARGIN;
        const bx2 = x2 + w2 + MARGIN;
        const by2 = y2 + h2 + MARGIN;

        // 重なり判定
        const overlapX = Math.max(0, Math.min(ax2, bx2) - Math.max(ax1, bx1));
        const overlapY = Math.max(0, Math.min(ay2, by2) - Math.max(ay1, by1));

        return overlapX * overlapY;
      }

      app.ticker.add(() => {
        const nodeArray = Array.from(nodes.values());

        // 各ノードペアで反発力を計算
        for (let i = 0; i < nodeArray.length; i++) {
          const nodeA = nodeArray[i];
          const idA = nodeA.id;

          // ドラッグ中のノードはスキップ
          if (draggingNodes.has(idA)) continue;

          const vel = velocities.get(idA);
          if (!vel) continue;

          let fx = 0;
          let fy = 0;

          for (let j = 0; j < nodeArray.length; j++) {
            if (i === j) continue;

            const nodeB = nodeArray[j];

            // 重なり面積を計算
            const overlapArea = calculateOverlapArea(
              nodeA.container.x, nodeA.container.y, nodeA.width, nodeA.height,
              nodeB.container.x, nodeB.container.y, nodeB.width, nodeB.height
            );

            if (overlapArea > 0) {
              // 中心間のベクトル
              const dx = nodeA.container.x - nodeB.container.x;
              const dy = nodeA.container.y - nodeB.container.y;
              const distance = Math.sqrt(dx * dx + dy * dy);

              if (distance > 0) {
                // 反発力は重なり面積に比例
                const force = BASE_REPULSION_STRENGTH * REPULSION_MULTIPLIER * overlapArea;
                fx += (dx / distance) * force;
                fy += (dy / distance) * force;
              }
            }
          }

          // 速度を更新
          vel.vx += fx * 0.016; // 60fps想定
          vel.vy += fy * 0.016;

          // 減衰を適用
          vel.vx *= DAMPING;
          vel.vy *= DAMPING;

          // 位置を更新
          nodeA.container.x += vel.vx * 0.016;
          nodeA.container.y += vel.vy * 0.016;

          // モデルの位置も更新
          const m = models.get(idA);
          if (m) {
            m.x = nodeA.container.x;
            m.y = nodeA.container.y;
          }

          // エッジを更新
          updateEdgesFor(idA);
        }

      });

      // API
      apiRef.current = {
        addNode,
        removeNode,
        clearAll,
        getSnapshot,
        loadSnapshot,
        panBy: (dx, dy) => {
          world.position.x += dx;
          world.position.y += dy;
        },
        zoomAtStagePoint: (stageX, stageY, factor) => {
          const oldScale = world.scale.x;
          const newScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, oldScale * factor));
          if (newScale === oldScale) return;
          const pt = new Point(stageX, stageY);
          const before = world.toLocal(pt);
          world.scale.set(newScale);
          const after = world.toLocal(pt);
          world.position.x += (after.x - before.x) * world.scale.x;
          world.position.y += (after.y - before.y) * world.scale.y;
        },
        getWorld: () => world,
        getNodeViews: () => nodes,
        getScreenSize: () => ({ width: app.screen.width, height: app.screen.height }),
        autoLayout,
        _updateSelection: (nodeIds: Set<NodeId>) => {
          selectedNodes.clear();
          for (const id of nodeIds) {
            selectedNodes.add(id);
          }
          // すべてのノードの見た目を更新
          for (const nodeId of nodes.keys()) {
            updateNodeSelection(nodeId);
          }
        },
      };
    })();

    return () => {
      mounted = false;
      apiRef.current = null;

      if (canvasEl && wheelHandler) canvasEl.removeEventListener("wheel", wheelHandler as EventListener);
      if (windowPointerUpHandler) window.removeEventListener("pointerup", windowPointerUpHandler as EventListener);

      if (!inited) return;

      try { (app as any).ticker?.stop?.(); } catch {}
      try { app.stage.removeChildren(); } catch {}
      try { if (canvasEl?.parentNode) canvasEl.parentNode.removeChild(canvasEl); } catch {}
      try { (app as any).renderer?.destroy?.(); } catch {}
    };
  }, []);

  const handleZoomIn = () => {
    const api = apiRef.current;
    if (!api) return;
    const world = api.getWorld();
    if (!world) return;
    const newScale = Math.min(10, world.scale.x * 1.2);
    world.scale.set(newScale);
    setZoom(Math.round(newScale * 100));
  };

  const handleZoomOut = () => {
    const api = apiRef.current;
    if (!api) return;
    const world = api.getWorld();
    if (!world) return;
    const newScale = Math.max(0.1, world.scale.x / 1.2);
    world.scale.set(newScale);
    setZoom(Math.round(newScale * 100));
  };

  const handleAutoLayout = () => {
    const api = apiRef.current;
    if (!api) return;
    api.autoLayout();
    // レイアウト後にすべて表示
    handleFitAllNodes();
  };

  const handleFitAllNodes = () => {
    const api = apiRef.current;
    if (!api) return;
    const world = api.getWorld();
    if (!world) return;
    const host = hostRef.current;
    if (!host) return;

    const nodeViews = api.getNodeViews();

    if (nodeViews.size === 0) {
      // ノードがない場合はリセット
      world.position.set(0, 0);
      world.scale.set(1);
      setZoom(100);
      return;
    }

    // すべてのノードのバウンディングボックスを計算
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    for (const nodeView of nodeViews.values()) {
      const x = nodeView.container.x;
      const y = nodeView.container.y;
      const w = nodeView.width;
      const h = nodeView.height;

      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + w);
      maxY = Math.max(maxY, y + h);
    }

    // バウンディングボックスの大きさ
    const width = maxX - minX;
    const height = maxY - minY;

    // PixiJSのスクリーンサイズを取得
    const screenSize = api.getScreenSize();
    const canvasWidth = screenSize.width;
    const canvasHeight = screenSize.height;
    const margin = 80;

    // すべてのノードが収まるスケールを計算
    const scaleX = (canvasWidth - margin * 2) / width;
    const scaleY = (canvasHeight - margin * 2) / height;
    // スケールの上限を1.0に制限（拡大しない）
    const scale = Math.min(Math.max(0.1, Math.min(scaleX, scaleY)), 1.0);

    // スケールを適用
    world.scale.set(scale);

    // バウンディングボックスの中心をキャンバスの中心に配置
    const bboxCenterX = (minX + maxX) / 2;
    const bboxCenterY = (minY + maxY) / 2;
    const newPosX = canvasWidth / 2 - bboxCenterX * scale;
    const newPosY = canvasHeight / 2 - bboxCenterY * scale;

    world.position.set(newPosX, newPosY);

    setZoom(Math.round(scale * 100));
  };

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
        background: "#fafbfc",
        overflow: "hidden",
      }}
    >
      <div
        ref={hostRef}
        style={{
          width: "100%",
          height: "100%",
          overflow: "hidden",
        }}
      />

      {/* Canvas Controls Overlay */}
      <div
        style={{
          position: "absolute",
          top: 16,
          right: 16,
          display: "flex",
          flexDirection: "column",
          gap: 8,
          zIndex: 100,
        }}
      >
        {/* Zoom Level Display */}
        <div
          style={{
            background: "rgba(255, 255, 255, 0.95)",
            padding: "8px 12px",
            borderRadius: 6,
            border: "1px solid #e5e7eb",
            fontSize: 13,
            fontWeight: 600,
            color: "#374151",
            textAlign: "center",
            boxShadow: "0 2px 8px rgba(0,0,0,.08)",
          }}
        >
          {zoom}%
        </div>

        {/* Control Buttons */}
        <div
          style={{
            background: "rgba(255, 255, 255, 0.95)",
            padding: 8,
            borderRadius: 6,
            border: "1px solid #e5e7eb",
            display: "flex",
            flexDirection: "column",
            gap: 6,
            boxShadow: "0 2px 8px rgba(0,0,0,.08)",
          }}
        >
          <button
            onClick={handleZoomIn}
            title="ズームイン"
            style={{
              width: 36,
              height: 36,
              padding: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
              fontWeight: "bold",
              borderRadius: 4,
            }}
          >
            +
          </button>
          <button
            onClick={handleZoomOut}
            title="ズームアウト"
            style={{
              width: 36,
              height: 36,
              padding: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
              fontWeight: "bold",
              borderRadius: 4,
            }}
          >
            −
          </button>
          <div
            style={{
              height: 1,
              background: "#e5e7eb",
              margin: "2px 0",
            }}
          />
          <button
            onClick={handleFitAllNodes}
            title="すべて表示"
            style={{
              width: 36,
              height: 36,
              padding: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 16,
              borderRadius: 4,
            }}
          >
            ⊡
          </button>
        </div>

        {/* Auto Layout Button */}
        <div
          style={{
            background: "rgba(255, 255, 255, 0.95)",
            padding: 8,
            borderRadius: 6,
            border: "1px solid #e5e7eb",
            boxShadow: "0 2px 8px rgba(0,0,0,.08)",
          }}
        >
          <button
            onClick={handleAutoLayout}
            title="自動整理"
            style={{
              width: 36,
              height: 36,
              padding: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 16,
              borderRadius: 4,
            }}
          >
            ⚡
          </button>
        </div>
      </div>

      {/* Instructions */}
      <div
        style={{
          position: "absolute",
          bottom: 16,
          left: 16,
          background: "rgba(255, 255, 255, 0.95)",
          padding: "10px 14px",
          borderRadius: 6,
          border: "1px solid #e5e7eb",
          fontSize: 12,
          color: "#6b7280",
          boxShadow: "0 2px 8px rgba(0,0,0,.08)",
        }}
      >
        <div><strong>操作:</strong> ドラッグで移動 • ホイールでズーム</div>
      </div>
    </div>
  );
});

export default CanvasPanel;
