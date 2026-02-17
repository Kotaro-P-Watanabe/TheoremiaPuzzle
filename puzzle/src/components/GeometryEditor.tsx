// puzzle/src/components/GeometryEditor.tsx
import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { Point, Segment, Constraint, Angle, Circle } from './geometryTypes';
import {
  getNextLabel,
  distance,
  checkConstraintSatisfied,
  calculateSnapPosition,
  getCircleRadius
} from './geometryTypes';

// ツールモード定義
export type ToolMode =
  | 'select'      // 1: 選択モード（オブジェクトを掴んでいない時はパン）
  | 'addPoint'    // 2: 点追加
  | 'addSegment'  // 3: 線分追加
  | 'eqLength'    // 4: 等長制約
  | 'eqAngle'     // 5: 等角制約
  | 'perpendicular' // 6: 垂直制約
  | 'parallel'    // 7: 平行制約
  | 'delete'      // 8: 削除
  | 'addCircle'   // 9: 円追加
  | 'eqRadius'    // 等半径制約
  | 'zoom';       // 0: ズームモード

const TOOL_MODES: ToolMode[] = [
  'select', 'addPoint', 'addSegment', 'eqLength', 'eqAngle',
  'perpendicular', 'parallel', 'delete', 'addCircle', 'eqRadius', 'zoom'
];

const TOOL_LABELS: Record<ToolMode, string> = {
  select: '選択',
  addPoint: '点',
  addSegment: '線分',
  eqLength: '等長',
  eqAngle: '等角',
  perpendicular: '垂直',
  parallel: '平行',
  delete: '削除',
  addCircle: '円',
  eqRadius: '等半径',
  zoom: 'ズーム'
};

const TOOL_ICONS: Record<ToolMode, string> = {
  select: '⬆',
  addPoint: '●',
  addSegment: '─',
  eqLength: '=',
  eqAngle: '∠',
  perpendicular: '⊥',
  parallel: '∥',
  delete: '✕',
  addCircle: '○',
  eqRadius: '⊚',
  zoom: '🔍'
};

// カスタムカーソルを生成（矢印カーソル + アイコンバッジ）
const createCustomCursor = (icon: string): string => {
  // SVGでカーソル画像を作成（矢印 + 右下にアイコンバッジ、丸囲みなし）
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
      <!-- 矢印カーソル -->
      <path d="M 2 2 L 2 22 L 8 16 L 12 26 L 16 24 L 12 14 L 18 14 Z"
            fill="white" stroke="black" stroke-width="1"/>
      <!-- アイコンバッジ（右下、丸囲みなし） -->
      <text x="24" y="28" text-anchor="middle" dominant-baseline="central"
            font-size="16" font-family="Arial, sans-serif" fill="black">${icon}</text>
    </svg>
  `.trim();

  // data URI形式に変換
  const encoded = encodeURIComponent(svg);
  return `url("data:image/svg+xml,${encoded}") 2 2, auto`;
};

const TOOL_CURSORS: Record<ToolMode, string> = {
  select: 'grab',
  addPoint: createCustomCursor(TOOL_ICONS.addPoint),
  addSegment: createCustomCursor(TOOL_ICONS.addSegment),
  eqLength: createCustomCursor(TOOL_ICONS.eqLength),
  eqAngle: createCustomCursor(TOOL_ICONS.eqAngle),
  perpendicular: createCustomCursor(TOOL_ICONS.perpendicular),
  parallel: createCustomCursor(TOOL_ICONS.parallel),
  delete: createCustomCursor(TOOL_ICONS.delete),
  addCircle: createCustomCursor(TOOL_ICONS.addCircle),
  eqRadius: createCustomCursor(TOOL_ICONS.eqRadius),
  zoom: 'zoom-in'
};

interface Props {
  onClose?: () => void;
}

const GeometryEditor: React.FC<Props> = ({ onClose }) => {
  // ウィンドウ状態
  const [position, setPosition] = useState({ x: 100, y: 100 });
  const [size, setSize] = useState({ width: 600, height: 400 });
  const [isMinimized, setIsMinimized] = useState(false);
  const [isDraggingWindow, setIsDraggingWindow] = useState(false);
  const [isResizing, setIsResizing] = useState(false);

  // ツール状態
  const [currentTool, setCurrentTool] = useState<ToolMode>('select');

  // 図形データ
  const [points, setPoints] = useState<Point[]>([]);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [angles, setAngles] = useState<Angle[]>([]);
  const [circles, setCircles] = useState<Circle[]>([]);
  const [constraints, setConstraints] = useState<Constraint[]>([]);
  const [selectedPointIds, setSelectedPointIds] = useState<Set<string>>(new Set());
  const [selectedSegmentIds, setSelectedSegmentIds] = useState<Set<string>>(new Set());

  // アンドゥ・リドゥ用履歴
  type HistoryState = {
    points: Point[];
    segments: Segment[];
    angles: Angle[];
    circles: Circle[];
    constraints: Constraint[];
  };
  const [history, setHistory] = useState<HistoryState[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // SVGビューポート状態
  const [viewBox, setViewBox] = useState({ x: -300, y: -200, width: 600, height: 400 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStartPos, setPanStartPos] = useState({ x: 0, y: 0 });
  const [viewBoxAtPanStart, setViewBoxAtPanStart] = useState({ x: 0, y: 0, width: 0, height: 0 });

  // インタラクション状態
  const [isDraggingPoint, setIsDraggingPoint] = useState(false);
  const [draggedPointId, setDraggedPointId] = useState<string | null>(null);
  const [tempSegmentStart, setTempSegmentStart] = useState<string | null>(null); // 線分追加中の開始点
  const [tempSegmentMousePos, setTempSegmentMousePos] = useState<{ x: number; y: number } | null>(null); // 線分ドラッグ中のマウス位置
  const [isDraggingSegment, setIsDraggingSegment] = useState(false); // 線分ドラッグ中フラグ
  const [tempConstraintSegment, setTempConstraintSegment] = useState<string | null>(null); // 制約追加中の1つ目の線分
  const [tempAnglePoints, setTempAnglePoints] = useState<string[]>([]); // 等角制約追加中の点（3点選択）
  const [tempAngleId, setTempAngleId] = useState<string | null>(null); // 等角制約追加中の1つ目の角
  const [isDraggingAngle, setIsDraggingAngle] = useState(false); // 角のドラッグ中フラグ
  const [tempAngleDragPoints, setTempAngleDragPoints] = useState<string[]>([]); // 角のドラッグ中の点（0〜3点）
  const [tempAngleMousePos, setTempAngleMousePos] = useState<{ x: number; y: number } | null>(null); // 角のドラッグ中のマウス位置
  const [snapPosition, setSnapPosition] = useState<{ x: number; y: number } | null>(null); // スナップ表示用
  const [tempCircleCenter, setTempCircleCenter] = useState<string | null>(null); // 円追加中の中心点
  const [tempConstraintCircle, setTempConstraintCircle] = useState<string | null>(null); // 等半径制約追加中の1つ目の円

  // 名前編集状態
  const [editingPointId, setEditingPointId] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState('');


  // アンドゥ
  const undo = useCallback(() => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      const state = history[newIndex];
      isRestoringFromHistory.current = true;
      setPoints(state.points);
      setSegments(state.segments);
      setAngles(state.angles);
      setCircles(state.circles);
      setConstraints(state.constraints);
      setHistoryIndex(newIndex);
    }
  }, [history, historyIndex]);

  // リドゥ
  const redo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      const state = history[newIndex];
      isRestoringFromHistory.current = true;
      setPoints(state.points);
      setSegments(state.segments);
      setAngles(state.angles);
      setCircles(state.circles);
      setConstraints(state.constraints);
      setHistoryIndex(newIndex);
    }
  }, [history, historyIndex]);

  // ドラッグ関連の参照
  const dragStartPos = useRef({ x: 0, y: 0 });
  const windowRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const idCounter = useRef(0);
  const isRestoringFromHistory = useRef(false); // 履歴復元中フラグ

  // SVG座標変換
  const svgPointFromEvent = useCallback(
    (e: React.MouseEvent<SVGSVGElement>): { x: number; y: number } | null => {
      if (!svgRef.current) return null;
      const svg = svgRef.current;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const transformed = pt.matrixTransform(svg.getScreenCTM()?.inverse());
      return { x: Math.round(transformed.x), y: Math.round(transformed.y) };
    },
    []
  );

  // 点を追加
  const addPoint = useCallback((x: number, y: number) => {
    const usedLabels = new Set(points.map(p => p.label));
    const label = getNextLabel(usedLabels);
    const newPoint: Point = {
      id: `point-${idCounter.current++}`,
      x,
      y,
      label
    };
    setPoints(prev => [...prev, newPoint]);
  }, [points]);

  // 点を削除
  const deletePoint = useCallback((pointId: string) => {
    setPoints(prev => prev.filter(p => p.id !== pointId));
    // この点を使っている線分も削除
    setSegments(prev => prev.filter(s => s.pointId1 !== pointId && s.pointId2 !== pointId));
    setSelectedPointIds(prev => {
      const next = new Set(prev);
      next.delete(pointId);
      return next;
    });
  }, []);

  // 線分を追加
  const addSegment = useCallback((pointId1: string, pointId2: string) => {
    // 同じ線分が既に存在するかチェック
    const exists = segments.some(
      s =>
        (s.pointId1 === pointId1 && s.pointId2 === pointId2) ||
        (s.pointId1 === pointId2 && s.pointId2 === pointId1)
    );
    if (exists) return;

    const newSegment: Segment = {
      id: `segment-${idCounter.current++}`,
      pointId1,
      pointId2
    };
    setSegments(prev => [...prev, newSegment]);
  }, [segments]);

  // 線分を削除
  const deleteSegment = useCallback((segmentId: string) => {
    setSegments(prev => prev.filter(s => s.id !== segmentId));
    // この線分を使っている制約も削除
    setConstraints(prev => prev.filter(c => !c.elementIds.includes(segmentId)));
    setSelectedSegmentIds(prev => {
      const next = new Set(prev);
      next.delete(segmentId);
      return next;
    });
  }, []);

  // 角を追加
  const addAngle = useCallback((point1Id: string, vertexId: string, point2Id: string): string => {
    const newAngle: Angle = {
      id: `angle-${idCounter.current++}`,
      point1Id,
      vertexId,
      point2Id
    };
    setAngles(prev => {
      const updated = [...prev, newAngle];
      return updated;
    });
    return newAngle.id;
  }, []);

  // 円を追加
  const addCircle = useCallback((centerId: string, radiusPointId?: string, tangentSegmentId?: string) => {
    const newCircle: Circle = {
      id: `circle-${idCounter.current++}`,
      type: radiusPointId ? 'centerAndPoint' : 'centerAndTangent',
      centerId,
      radiusPointId,
      tangentSegmentId
    };
    setCircles(prev => [...prev, newCircle]);
  }, []);

  // 円を削除
  const deleteCircle = useCallback((circleId: string) => {
    setCircles(prev => prev.filter(c => c.id !== circleId));
    // この円を使っている制約も削除
    setConstraints(prev => prev.filter(c => !c.elementIds.includes(circleId)));
  }, []);

  // 制約を追加
  const addConstraint = useCallback((type: Constraint['type'], elementId1: string, elementId2: string) => {
    // 同じ制約が既に存在するかチェック
    const exists = constraints.some(
      c =>
        c.type === type &&
        ((c.elementIds[0] === elementId1 && c.elementIds[1] === elementId2) ||
         (c.elementIds[0] === elementId2 && c.elementIds[1] === elementId1))
    );
    if (exists) {
      return;
    }

    const newConstraint: Constraint = {
      id: `constraint-${idCounter.current++}`,
      type,
      elementIds: [elementId1, elementId2],
      satisfied: false // 初期値、後で更新
    };
    setConstraints(prev => {
      const updated = [...prev, newConstraint];
      return updated;
    });
  }, [constraints]);

  // 制約を削除
  const deleteConstraint = useCallback((constraintId: string) => {
    setConstraints(prev => prev.filter(c => c.id !== constraintId));
  }, []);

  // 点を移動
  const movePoint = useCallback((pointId: string, x: number, y: number) => {
    setPoints(prev =>
      prev.map(p => (p.id === pointId ? { ...p, x, y } : p))
    );
  }, []);

  // クリックで最も近い点を見つける
  const findPointAt = useCallback(
    (x: number, y: number, threshold: number = 15): Point | null => {
      let nearest: Point | null = null;
      let minDist = threshold;
      for (const p of points) {
        const dist = distance(p, { id: '', x, y, label: '' });
        if (dist < minDist) {
          minDist = dist;
          nearest = p;
        }
      }
      return nearest;
    },
    [points]
  );

  // クリックで最も近い線分を見つける
  const findSegmentAt = useCallback(
    (x: number, y: number, threshold: number = 10): Segment | null => {
      for (const seg of segments) {
        const p1 = points.find(p => p.id === seg.pointId1);
        const p2 = points.find(p => p.id === seg.pointId2);
        if (!p1 || !p2) continue;

        // 点と線分の距離を計算
        const A = x - p1.x;
        const B = y - p1.y;
        const C = p2.x - p1.x;
        const D = p2.y - p1.y;

        const dot = A * C + B * D;
        const lenSq = C * C + D * D;
        let param = -1;
        if (lenSq !== 0) param = dot / lenSq;

        let xx, yy;
        if (param < 0) {
          xx = p1.x;
          yy = p1.y;
        } else if (param > 1) {
          xx = p2.x;
          yy = p2.y;
        } else {
          xx = p1.x + param * C;
          yy = p1.y + param * D;
        }

        const dx = x - xx;
        const dy = y - yy;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < threshold) return seg;
      }
      return null;
    },
    [points, segments]
  );

  // クリックで最も近い制約マークを見つける
  const findConstraintAt = useCallback(
    (x: number, y: number, threshold: number = 20): Constraint | null => {
      for (const constraint of constraints) {
        if (constraint.elementIds.length !== 2) continue;
        const seg1 = segments.find(s => s.id === constraint.elementIds[0]);
        const seg2 = segments.find(s => s.id === constraint.elementIds[1]);
        if (!seg1 || !seg2) continue;

        const seg1p1 = points.find(p => p.id === seg1.pointId1);
        const seg1p2 = points.find(p => p.id === seg1.pointId2);
        if (!seg1p1 || !seg1p2) continue;

        // 線分1の中点
        const mid1x = (seg1p1.x + seg1p2.x) / 2;
        const mid1y = (seg1p1.y + seg1p2.y) / 2;

        const dist = Math.sqrt((x - mid1x) ** 2 + (y - mid1y) ** 2);
        if (dist < threshold) return constraint;
      }
      return null;
    },
    [constraints, segments, points]
  );

  // クリックで円を見つける
  const findCircleAt = useCallback(
    (x: number, y: number, threshold: number = 10): Circle | null => {
      for (const circle of circles) {
        const center = points.find(p => p.id === circle.centerId);
        if (!center) continue;

        const radius = getCircleRadius(circle, points, segments);
        if (radius === null) continue;

        const dist = Math.sqrt((x - center.x) ** 2 + (y - center.y) ** 2);
        // 円周付近をクリックしたか判定（半径±threshold）
        if (Math.abs(dist - radius) < threshold) {
          return circle;
        }
      }
      return null;
    },
    [circles, points, segments]
  );

  // 制約の充足判定を更新（点や線分、角が変更されたとき）
  useEffect(() => {
    setConstraints(prev => {
      let changed = false;
      const updated = prev.map(c => {
        const newSatisfied = checkConstraintSatisfied(c, points, segments, angles, circles);
        if (newSatisfied !== c.satisfied) {
          changed = true;
          return { ...c, satisfied: newSatisfied };
        }
        return c;
      });
      return changed ? updated : prev;
    });
  }, [points, segments, angles, circles]);

  // 図形の構造が変更されたら履歴に保存（点の移動は無視、追加・削除のみ）
  useEffect(() => {
    if (isRestoringFromHistory.current) {
      isRestoringFromHistory.current = false;
      return;
    }

    // 初期状態（全て空）の場合は履歴に保存しない
    if (points.length === 0 && segments.length === 0 && angles.length === 0 && circles.length === 0 && constraints.length === 0) {
      return;
    }

    // 履歴に保存（点の座標は現在の状態で保存、構造の変更のみをトリガー）
    const newState: HistoryState = {
      points: [...points],
      segments: [...segments],
      angles: [...angles],
      circles: [...circles],
      constraints: [...constraints]
    };

    setHistoryIndex(prevIndex => {
      setHistory(prevHistory => {
        const newHistory = prevHistory.slice(0, prevIndex + 1);
        newHistory.push(newState);

        // 履歴の最大数を50に制限
        if (newHistory.length > 50) {
          newHistory.shift();
        }

        return newHistory;
      });

      const newIndex = prevIndex + 1;
      return newIndex >= 50 ? 49 : newIndex;
    });
  }, [points.length, segments.length, angles.length, circles.length, constraints.length]);

  // ズーム処理（マウス位置を中心に）
  const zoomAt = useCallback((clientX: number, clientY: number, zoomFactor: number) => {
    if (!svgRef.current) return;

    const svg = svgRef.current;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const svgPoint = pt.matrixTransform(svg.getScreenCTM()?.inverse());

    setViewBox(prev => {
      const newWidth = prev.width * zoomFactor;
      const newHeight = prev.height * zoomFactor;

      // マウス位置を中心にズーム
      const dx = svgPoint.x - prev.x;
      const dy = svgPoint.y - prev.y;
      const newX = svgPoint.x - dx * zoomFactor;
      const newY = svgPoint.y - dy * zoomFactor;

      return {
        x: newX,
        y: newY,
        width: newWidth,
        height: newHeight
      };
    });
  }, []);

  // SVGキャンバスクリック
  const handleSVGClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      const pos = svgPointFromEvent(e);
      if (!pos) return;

      const clickedPoint = findPointAt(pos.x, pos.y);
      const clickedSegment = findSegmentAt(pos.x, pos.y);
      const clickedConstraint = findConstraintAt(pos.x, pos.y);

      switch (currentTool) {
        case 'addPoint':
          if (!clickedPoint) {
            addPoint(pos.x, pos.y);
          }
          break;

        case 'addSegment':
          // ドラッグ方式のみ対応（クリック方式は無効化）
          // 何もしない（マウスダウン・ドラッグ・マウスアップで処理）
          break;

        case 'select':
          if (clickedPoint) {
            // 点を選択
            setSelectedPointIds(prev => {
              const next = new Set(prev);
              if (next.has(clickedPoint.id)) {
                next.delete(clickedPoint.id);
              } else {
                next.add(clickedPoint.id);
              }
              return next;
            });
          } else if (clickedSegment) {
            // 線分を選択
            setSelectedSegmentIds(prev => {
              const next = new Set(prev);
              if (next.has(clickedSegment.id)) {
                next.delete(clickedSegment.id);
              } else {
                next.add(clickedSegment.id);
              }
              return next;
            });
          } else {
            // 何もない場所をクリック → 選択解除
            setSelectedPointIds(new Set());
            setSelectedSegmentIds(new Set());
          }
          break;

        case 'delete':
          if (clickedPoint) {
            deletePoint(clickedPoint.id);
          } else if (clickedConstraint) {
            deleteConstraint(clickedConstraint.id);
          } else if (clickedSegment) {
            deleteSegment(clickedSegment.id);
          } else {
            // 円をクリックしたかチェック
            const clickedCircle = findCircleAt(pos.x, pos.y);
            if (clickedCircle) {
              deleteCircle(clickedCircle.id);
            }
          }
          break;

        case 'eqLength':
        case 'perpendicular':
        case 'parallel':
          // 制約追加モード：2つの線分を選択
          if (clickedSegment) {
            if (!tempConstraintSegment) {
              // 最初の線分を選択
              setTempConstraintSegment(clickedSegment.id);
            } else if (tempConstraintSegment !== clickedSegment.id) {
              // 2番目の線分を選択して制約作成
              addConstraint(currentTool, tempConstraintSegment, clickedSegment.id);
              setTempConstraintSegment(null);
            }
          }
          break;

        case 'eqAngle':
          // ドラッグ方式のみ対応（クリック方式は無効化）
          // 何もしない（マウスダウン・ドラッグ・マウスアップで処理）
          break;

        case 'addCircle':
          // 円追加モード：中心点→点または線分を選択
          if (clickedSegment && tempCircleCenter) {
            // 線分をクリック：接線として円作成（中心+接線）
            addCircle(tempCircleCenter, undefined, clickedSegment.id);
            setTempCircleCenter(null);
          }
          break;

        case 'eqRadius':
          // 等半径制約モード：2つの円を選択
          const clickedCircle = findCircleAt(pos.x, pos.y);
          if (clickedCircle) {
            if (!tempConstraintCircle) {
              setTempConstraintCircle(clickedCircle.id);
            } else if (tempConstraintCircle !== clickedCircle.id) {
              addConstraint('eqRadius', tempConstraintCircle, clickedCircle.id);
              setTempConstraintCircle(null);
            }
          }
          break;
      }
    },
    [
      currentTool,
      tempSegmentStart,
      tempConstraintSegment,
      tempAnglePoints,
      tempAngleId,
      tempCircleCenter,
      tempConstraintCircle,
      svgPointFromEvent,
      findPointAt,
      findSegmentAt,
      findConstraintAt,
      findCircleAt,
      addPoint,
      addSegment,
      addAngle,
      addCircle,
      deletePoint,
      deleteSegment,
      deleteCircle,
      deleteConstraint,
      addConstraint,
      circles,
      points
    ]
  );

  // 点のドラッグ開始
  const handlePointMouseDown = useCallback(
    (e: React.MouseEvent, pointId: string) => {
      if (currentTool === 'select') {
        // 選択モード：点のドラッグ移動
        e.stopPropagation(); // SVGクリックを抑制
        setIsDraggingPoint(true);
        setDraggedPointId(pointId);
      } else if (currentTool === 'addSegment') {
        // 線分追加モード：ドラッグで線分を作成
        setTempSegmentStart(pointId);
        // isDraggingSegmentはマウスムーブで設定（ドラッグ判定）
      } else if (currentTool === 'eqAngle') {
        // 等角制約モード：ドラッグで角を作成
        setTempAngleDragPoints([pointId]);
        // isDraggingAngleはマウスムーブで設定（ドラッグ判定）
      } else if (currentTool === 'addCircle') {
        // 円追加モード：点をクリック
        if (!tempCircleCenter) {
          // 最初のクリック：中心点を選択
          setTempCircleCenter(pointId);
        } else if (tempCircleCenter !== pointId) {
          // 2番目のクリック：通る点を選択して円作成
          addCircle(tempCircleCenter, pointId, undefined);
          setTempCircleCenter(null);
        }
      }
    },
    [currentTool, tempCircleCenter, addCircle]
  );

  // 点のドラッグ中
  const handleSVGMouseMove = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      // パン中
      if (isPanning) {
        const dx = e.clientX - panStartPos.x;
        const dy = e.clientY - panStartPos.y;

        // viewBoxのスケールを考慮
        if (svgRef.current) {
          const rect = svgRef.current.getBoundingClientRect();
          const scaleX = viewBoxAtPanStart.width / rect.width;
          const scaleY = viewBoxAtPanStart.height / rect.height;

          setViewBox({
            x: viewBoxAtPanStart.x - dx * scaleX,
            y: viewBoxAtPanStart.y - dy * scaleY,
            width: viewBoxAtPanStart.width,
            height: viewBoxAtPanStart.height
          });
        }
        return;
      }

      const pos = svgPointFromEvent(e);
      if (!pos) return;

      if (isDraggingPoint && draggedPointId) {
        // 選択モード：点を移動
        // スナップ計算
        const snapResult = calculateSnapPosition(
          draggedPointId,
          pos.x,
          pos.y,
          constraints,
          points,
          segments,
          angles, // 等角制約のために angles を追加
          50 // スナップ閾値を50ピクセルに
        );

        if (snapResult.snapped) {
          // スナップ位置に吸着
          movePoint(draggedPointId, snapResult.x, snapResult.y);
          setSnapPosition({ x: snapResult.x, y: snapResult.y });
        } else {
          // 通常の移動
          movePoint(draggedPointId, pos.x, pos.y);
          setSnapPosition(null);
        }
      } else if (tempSegmentStart && !isDraggingSegment) {
        // 線分追加モード：マウスが移動したらドラッグ開始
        setIsDraggingSegment(true);
        setTempSegmentMousePos(pos);
      } else if (isDraggingSegment && tempSegmentStart) {
        // 線分追加モード：ドラッグ中のマウス位置を更新
        setTempSegmentMousePos(pos);

        // 通過点の検出（始点以外の点を検出）
        const nearbyPoint = findPointAt(pos.x, pos.y, 15);
        if (nearbyPoint && nearbyPoint.id !== tempSegmentStart) {
          // 新しい点に到達した：線分を確定し、その点から次の線分を開始
          addSegment(tempSegmentStart, nearbyPoint.id);
          setTempSegmentStart(nearbyPoint.id);
          // ドラッグは継続（isDraggingSegmentはtrueのまま）
        }
      } else if (tempAngleDragPoints.length > 0 && !isDraggingAngle) {
        // 等角制約モード：マウスが移動したらドラッグ開始
        setIsDraggingAngle(true);
        setTempAngleMousePos(pos);
      } else if (isDraggingAngle && tempAngleDragPoints.length > 0) {
        // 等角制約モード：ドラッグ中のマウス位置を更新し、通過する点を検出
        setTempAngleMousePos(pos);

        // 通過点の検出（始点以外の点を検出）
        const nearbyPoint = findPointAt(pos.x, pos.y, 20);
        if (nearbyPoint && !tempAngleDragPoints.includes(nearbyPoint.id)) {
          // 新しい点を通過した
          const newPoints = [...tempAngleDragPoints, nearbyPoint.id];
          setTempAngleDragPoints(newPoints);
        }
      }
    },
    [isPanning, panStartPos, viewBoxAtPanStart, isDraggingPoint, draggedPointId, isDraggingSegment, tempSegmentStart, isDraggingAngle, tempAngleDragPoints, constraints, points, segments, angles, svgPointFromEvent, movePoint, findPointAt]
  );

  // 点のドラッグ終了
  const handleSVGMouseUp = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      // パン終了
      if (isPanning) {
        setIsPanning(false);
        return;
      }

      const pos = svgPointFromEvent(e);

      if (isDraggingSegment && tempSegmentStart) {
        // 線分ドラッグ終了：着地点を検出
        if (pos) {
          const targetPoint = findPointAt(pos.x, pos.y);
          if (targetPoint && targetPoint.id !== tempSegmentStart) {
            // 別の点に着地した場合、線分を作成
            addSegment(tempSegmentStart, targetPoint.id);
          }
        }
        // リセット
        setIsDraggingSegment(false);
        setTempSegmentStart(null);
        setTempSegmentMousePos(null);
        e.stopPropagation(); // SVGクリックを抑制（ドラッグ方式で処理完了）
      } else if (tempSegmentStart && !isDraggingSegment) {
        // ドラッグせずにクリックだけで離した場合：線分作成をキャンセル
        setTempSegmentStart(null);
        setTempSegmentMousePos(null);
      } else if (isDraggingAngle && tempAngleDragPoints.length > 0) {
        // 角のドラッグ終了
        // 3点揃っているかチェック
        if (tempAngleDragPoints.length === 3) {
          // 3点揃っている場合、角を作成

          if (!tempAngleId) {
            // 1つ目の角を作成
            const angleId = addAngle(tempAngleDragPoints[0], tempAngleDragPoints[1], tempAngleDragPoints[2]);
            setTempAngleId(angleId);
            setTempAngleDragPoints([]);
            setIsDraggingAngle(false);
            setTempAngleMousePos(null);
          } else {
            // 2つ目の角を作成し、制約を追加
            const angleId2 = addAngle(tempAngleDragPoints[0], tempAngleDragPoints[1], tempAngleDragPoints[2]);
            addConstraint('eqAngle', tempAngleId, angleId2);
            setTempAngleId(null);
            setTempAngleDragPoints([]);
            setIsDraggingAngle(false);
            setTempAngleMousePos(null);
          }
          e.stopPropagation();
        } else {
          // 3点未満でマウスアップ → 取り消し
          setTempAngleDragPoints([]);
          setIsDraggingAngle(false);
          setTempAngleMousePos(null);
        }
      } else if (tempAngleDragPoints.length > 0 && !isDraggingAngle) {
        // ドラッグせずにクリックだけで離した場合：キャンセル
        setTempAngleDragPoints([]);
        setTempAngleMousePos(null);
      } else {
        // 選択モード：点のドラッグ終了
        setIsDraggingPoint(false);
        setDraggedPointId(null);
        setSnapPosition(null);
      }
    },
    [isPanning, isDraggingSegment, tempSegmentStart, isDraggingAngle, tempAngleDragPoints, tempAngleId, svgPointFromEvent, findPointAt, addSegment, addAngle, addConstraint]
  );

  // 点のダブルクリックで名前編集
  const handlePointDoubleClick = useCallback((e: React.MouseEvent, point: Point) => {
    e.stopPropagation();
    setEditingPointId(point.id);
    setEditingLabel(point.label);
  }, []);

  // 名前編集確定
  const handleLabelChange = useCallback(() => {
    if (editingPointId && editingLabel) {
      const label = editingLabel.toUpperCase().slice(0, 1); // 1文字、大文字
      if (label.match(/[A-Z]/)) {
        setPoints(prev =>
          prev.map(p => (p.id === editingPointId ? { ...p, label } : p))
        );
      }
    }
    setEditingPointId(null);
    setEditingLabel('');
  }, [editingPointId, editingLabel]);

  // 制約マークの右クリック処理
  const handleConstraintRightClick = useCallback((e: React.MouseEvent, constraintId: string) => {
    e.preventDefault();
    e.stopPropagation();
    deleteConstraint(constraintId);
  }, [deleteConstraint]);

  // パン開始
  const startPan = useCallback((e: React.MouseEvent) => {
    setIsPanning(true);
    setPanStartPos({ x: e.clientX, y: e.clientY });
    setViewBoxAtPanStart({ ...viewBox });
  }, [viewBox]);

  // ツール切り替え（数字キー 1-0）とアンドゥ・リドゥ
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 編集中は無視
      if (editingPointId) return;

      // Ctrl+Z: アンドゥ
      if (e.ctrlKey && e.key === 'z') {
        undo();
        e.preventDefault();
        return;
      }

      // Ctrl+Y: リドゥ
      if (e.ctrlKey && e.key === 'y') {
        redo();
        e.preventDefault();
        return;
      }

      // 1-9, 0 キー
      if (e.key >= '1' && e.key <= '9') {
        const index = parseInt(e.key) - 1;
        if (index < TOOL_MODES.length) {
          const newTool = TOOL_MODES[index];
          setCurrentTool(newTool);
          // モード変更時に一時状態リセット
          if (newTool !== 'addSegment') {
            setTempSegmentStart(null);
            setTempSegmentMousePos(null);
            setIsDraggingSegment(false);
          }
          if (!['eqLength', 'perpendicular', 'parallel'].includes(newTool)) {
            setTempConstraintSegment(null);
          }
          if (newTool !== 'eqAngle') {
            setTempAnglePoints([]);
            setTempAngleId(null);
            setTempAngleDragPoints([]);
            setTempAngleMousePos(null);
            setIsDraggingAngle(false);
          }
          e.preventDefault();
        }
      } else if (e.key === '0') {
        setCurrentTool('zoom');
        setTempConstraintSegment(null);
        setTempSegmentStart(null);
        setTempSegmentMousePos(null);
        setIsDraggingSegment(false);
        setTempAnglePoints([]);
        setTempAngleId(null);
        setTempAngleDragPoints([]);
        setTempAngleMousePos(null);
        setIsDraggingAngle(false);
        e.preventDefault();
      } else if (e.key === 'Escape') {
        // Escapeで一時状態をリセット
        setTempSegmentStart(null);
        setTempSegmentMousePos(null);
        setIsDraggingSegment(false);
        setTempConstraintSegment(null);
        setTempAnglePoints([]);
        setTempAngleId(null);
        setTempAngleDragPoints([]);
        setTempAngleMousePos(null);
        setIsDraggingAngle(false);
        setSelectedPointIds(new Set());
        setSelectedSegmentIds(new Set());
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingPointId, undo, redo]);


  // タイトルバードラッグ開始
  const handleTitleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsDraggingWindow(true);
    dragStartPos.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y
    };
    e.preventDefault();
  };

  // リサイズハンドルドラッグ開始
  const handleResizeMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsResizing(true);
    dragStartPos.current = {
      x: e.clientX,
      y: e.clientY
    };
    e.stopPropagation();
    e.preventDefault();
  };

  // グローバルマウス移動（ウィンドウドラッグ・リサイズ）
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDraggingWindow) {
        setPosition({
          x: e.clientX - dragStartPos.current.x,
          y: e.clientY - dragStartPos.current.y
        });
      } else if (isResizing) {
        const dx = e.clientX - dragStartPos.current.x;
        const dy = e.clientY - dragStartPos.current.y;
        setSize(prev => ({
          width: Math.max(300, prev.width + dx),
          height: Math.max(200, prev.height + dy)
        }));
        dragStartPos.current = { x: e.clientX, y: e.clientY };
      }
    };

    const handleMouseUp = () => {
      setIsDraggingWindow(false);
      setIsResizing(false);
    };

    if (isDraggingWindow || isResizing) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDraggingWindow, isResizing]);

  // viewBoxの更新（サイズ変更時）
  useEffect(() => {
    const svgHeight = size.height - 88; // タイトルバー40 + ツールバー48
    setViewBox(prev => ({
      ...prev,
      width: size.width,
      height: svgHeight
    }));
  }, [size]);

  // ホイールイベントのネイティブリスナー登録（passive: falseでpreventDefaultを有効化）
  useEffect(() => {
    const windowElement = windowRef.current;
    if (!windowElement) return;

    const handleWheelNative = (e: WheelEvent) => {
      // Ctrl+ホイールでズーム
      if (e.ctrlKey) {
        const zoomFactor = e.deltaY > 0 ? 1.1 : 0.9;
        zoomAt(e.clientX, e.clientY, zoomFactor);
        e.preventDefault();
        return;
      }

      // 通常のホイールでツール切り替え
      const currentIndex = TOOL_MODES.indexOf(currentTool);
      const delta = e.deltaY > 0 ? 1 : -1;
      const newIndex = (currentIndex + delta + TOOL_MODES.length) % TOOL_MODES.length;
      const newTool = TOOL_MODES[newIndex];
      setCurrentTool(newTool);

      // モード変更時に一時状態リセット
      if (newTool !== 'addSegment') {
        setTempSegmentStart(null);
        setTempSegmentMousePos(null);
        setIsDraggingSegment(false);
      }
      if (!['eqLength', 'perpendicular', 'parallel'].includes(newTool)) {
        setTempConstraintSegment(null);
      }
      if (newTool !== 'eqAngle') {
        setTempAnglePoints([]);
        setTempAngleId(null);
        setTempAngleDragPoints([]);
        setTempAngleMousePos(null);
        setIsDraggingAngle(false);
      }

      e.preventDefault();
    };

    // passive: falseで登録してpreventDefaultを有効化
    windowElement.addEventListener('wheel', handleWheelNative, { passive: false });

    return () => {
      windowElement.removeEventListener('wheel', handleWheelNative);
    };
  }, [currentTool, zoomAt]);

  return (
    <div
      ref={windowRef}
      style={{
        position: 'absolute',
        left: position.x,
        top: position.y,
        width: size.width,
        height: isMinimized ? 40 : size.height,
        backgroundColor: '#fff',
        border: '2px solid #3b82f6',
        borderRadius: 8,
        boxShadow: '0 4px 16px rgba(0,0,0,0.2)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 1000,
        userSelect: 'none'
      }}
    >
      {/* タイトルバー */}
      <div
        onMouseDown={handleTitleMouseDown}
        style={{
          height: 40,
          backgroundColor: '#3b82f6',
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 12px',
          cursor: isDraggingWindow ? 'grabbing' : 'grab',
          borderTopLeftRadius: 6,
          borderTopRightRadius: 6,
          fontWeight: 600
        }}
      >
        <span>図形エディタ - {points.length}点, {segments.length}線分, {circles.length}円, {angles.length}角, {constraints.length}制約</span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            onClick={() => setIsMinimized(!isMinimized)}
            style={{
              background: 'rgba(255,255,255,0.2)',
              border: 'none',
              color: '#fff',
              width: 24,
              height: 24,
              borderRadius: 4,
              cursor: 'pointer',
              fontSize: 16,
              padding: 0
            }}
            title={isMinimized ? '展開' : '最小化'}
          >
            {isMinimized ? '□' : '─'}
          </button>
          <button
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.2)',
              border: 'none',
              color: '#fff',
              width: 24,
              height: 24,
              borderRadius: 4,
              cursor: 'pointer',
              fontSize: 16,
              padding: 0
            }}
            title="閉じる"
          >
            ✕
          </button>
        </div>
      </div>

      {/* コンテンツ（最小化時は非表示） */}
      {!isMinimized && (
        <>
          {/* ツールバー */}
          <div
            style={{
              height: 48,
              backgroundColor: '#f3f4f6',
              borderBottom: '1px solid #d1d5db',
              display: 'flex',
              alignItems: 'center',
              padding: '0 8px',
              gap: 4,
              flexWrap: 'wrap'
            }}
          >
            {TOOL_MODES.map((mode, index) => (
              <button
                key={mode}
                onClick={() => {
                  setCurrentTool(mode);
                  // モード変更時に一時状態リセット
                  if (mode !== 'addSegment') {
                    setTempSegmentStart(null);
                    setTempSegmentMousePos(null);
                    setIsDraggingSegment(false);
                  }
                  if (!['eqLength', 'perpendicular', 'parallel'].includes(mode)) {
                    setTempConstraintSegment(null);
                  }
                  if (mode !== 'eqAngle') {
                    setTempAnglePoints([]);
                    setTempAngleId(null);
                    setTempAngleDragPoints([]);
                    setTempAngleMousePos(null);
                    setIsDraggingAngle(false);
                  }
                }}
                style={{
                  backgroundColor: currentTool === mode ? '#3b82f6' : '#fff',
                  color: currentTool === mode ? '#fff' : '#374151',
                  border: '1px solid #d1d5db',
                  borderRadius: 4,
                  padding: '6px 12px',
                  cursor: 'pointer',
                  fontSize: 14,
                  fontWeight: 500,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  minWidth: 50,
                  gap: 2
                }}
                title={`${TOOL_LABELS[mode]} (${index + 1})`}
              >
                <span style={{ fontSize: 16 }}>{TOOL_ICONS[mode]}</span>
                <span style={{ fontSize: 10 }}>{TOOL_LABELS[mode]}</span>
              </button>
            ))}

            {/* アンドゥ・リドゥボタン */}
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
              <button
                onClick={undo}
                disabled={historyIndex <= 0}
                style={{
                  backgroundColor: '#fff',
                  color: historyIndex <= 0 ? '#9ca3af' : '#374151',
                  border: '1px solid #d1d5db',
                  borderRadius: 4,
                  padding: '6px 12px',
                  cursor: historyIndex <= 0 ? 'not-allowed' : 'pointer',
                  fontSize: 14,
                  fontWeight: 500,
                  opacity: historyIndex <= 0 ? 0.5 : 1
                }}
                title="元に戻す (Ctrl+Z)"
              >
                ↶ 戻す
              </button>
              <button
                onClick={redo}
                disabled={historyIndex >= history.length - 1}
                style={{
                  backgroundColor: '#fff',
                  color: historyIndex >= history.length - 1 ? '#9ca3af' : '#374151',
                  border: '1px solid #d1d5db',
                  borderRadius: 4,
                  padding: '6px 12px',
                  cursor: historyIndex >= history.length - 1 ? 'not-allowed' : 'pointer',
                  fontSize: 14,
                  fontWeight: 500,
                  opacity: historyIndex >= history.length - 1 ? 0.5 : 1
                }}
                title="やり直す (Ctrl+Y)"
              >
                ↷ 進む
              </button>
            </div>
          </div>

          {/* SVG描画領域 */}
          <div
            style={{
              flex: 1,
              position: 'relative',
              overflow: 'hidden',
              backgroundColor: '#fafafa'
            }}
          >
            <svg
              ref={svgRef}
              width="100%"
              height="100%"
              viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
              style={{
                border: '1px solid #e5e7eb',
                cursor:
                  isPanning ? 'grabbing' :
                  isDraggingPoint ? 'grabbing' :
                  isDraggingSegment ? TOOL_CURSORS.addSegment :
                  isDraggingAngle ? TOOL_CURSORS.eqAngle :
                  TOOL_CURSORS[currentTool]
              }}
              onMouseDown={(e) => {
                // 選択モードで、オブジェクトを掴んでいない場合はパン
                if (currentTool === 'select') {
                  startPan(e);
                }
              }}
              onClick={handleSVGClick}
              onMouseMove={handleSVGMouseMove}
              onMouseUp={handleSVGMouseUp}
              onContextMenu={(e) => e.preventDefault()}
            >
              {/* グリッド */}
              <defs>
                <pattern
                  id="grid"
                  width="20"
                  height="20"
                  patternUnits="userSpaceOnUse"
                >
                  <circle cx="10" cy="10" r="1" fill="#d1d5db" />
                </pattern>
              </defs>
              <rect
                x={viewBox.x}
                y={viewBox.y}
                width={viewBox.width}
                height={viewBox.height}
                fill="url(#grid)"
              />

              {/* 線分を描画 */}
              {segments.map(seg => {
                const p1 = points.find(p => p.id === seg.pointId1);
                const p2 = points.find(p => p.id === seg.pointId2);
                if (!p1 || !p2) return null;

                const isSelected = selectedSegmentIds.has(seg.id);
                const isTemp = tempSegmentStart === seg.pointId1 || tempSegmentStart === seg.pointId2;
                const isTempConstraint = tempConstraintSegment === seg.id;

                return (
                  <line
                    key={seg.id}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={isSelected ? '#ef4444' : (isTemp || isTempConstraint) ? '#fbbf24' : '#6b7280'}
                    strokeWidth={isSelected || isTempConstraint ? 3 : 2}
                    style={{
                      cursor:
                        currentTool === 'select' ? 'pointer' :
                        ['delete', 'eqLength', 'perpendicular', 'parallel', 'addCircle'].includes(currentTool)
                          ? TOOL_CURSORS[currentTool]
                          : 'inherit'
                    }}
                    onClick={() => {
                      if (currentTool === 'addCircle' && tempCircleCenter) {
                        addCircle(tempCircleCenter, undefined, seg.id);
                        setTempCircleCenter(null);
                      }
                    }}
                  />
                );
              })}

              {/* 円の描画 */}
              {circles.map(circle => {
                const center = points.find(p => p.id === circle.centerId);
                if (!center) return null;

                let radius = 0;
                if (circle.type === 'centerAndPoint' && circle.radiusPointId) {
                  const radiusPoint = points.find(p => p.id === circle.radiusPointId);
                  if (!radiusPoint) return null;
                  radius = Math.sqrt((radiusPoint.x - center.x) ** 2 + (radiusPoint.y - center.y) ** 2);
                } else if (circle.type === 'centerAndTangent' && circle.tangentSegmentId) {
                  const segment = segments.find(s => s.id === circle.tangentSegmentId);
                  if (!segment) return null;
                  const p1 = points.find(p => p.id === segment.pointId1);
                  const p2 = points.find(p => p.id === segment.pointId2);
                  if (!p1 || !p2) return null;

                  // 点から線分への距離を計算（垂線の長さ）
                  const dx = p2.x - p1.x;
                  const dy = p2.y - p1.y;
                  const len = Math.sqrt(dx * dx + dy * dy);
                  if (len < 0.001) return null;

                  const t = ((center.x - p1.x) * dx + (center.y - p1.y) * dy) / (len * len);
                  const projX = p1.x + t * dx;
                  const projY = p1.y + t * dy;
                  radius = Math.sqrt((center.x - projX) ** 2 + (center.y - projY) ** 2);
                }

                const isTempConstraint = tempConstraintCircle === circle.id;

                return (
                  <circle
                    key={circle.id}
                    cx={center.x}
                    cy={center.y}
                    r={radius}
                    fill="none"
                    stroke={isTempConstraint ? '#fbbf24' : '#3b82f6'}
                    strokeWidth={isTempConstraint ? 3 : 2}
                    style={{ cursor: currentTool === 'eqRadius' ? 'pointer' : 'inherit' }}
                  />
                );
              })}

              {/* 一時的な線分（線分追加モード中） */}
              {tempSegmentStart && tempSegmentMousePos && isDraggingSegment && (() => {
                const startPoint = points.find(p => p.id === tempSegmentStart);
                if (!startPoint) return null;

                return (
                  <line
                    x1={startPoint.x}
                    y1={startPoint.y}
                    x2={tempSegmentMousePos.x}
                    y2={tempSegmentMousePos.y}
                    stroke="#fbbf24"
                    strokeWidth={2}
                    strokeDasharray="5,5"
                    style={{ pointerEvents: 'none' }}
                  />
                );
              })()}

              {/* 一時的な角（等角制約モード中） */}
              {tempAngleDragPoints.length > 0 && (() => {
                const lines = [];

                // 確定した点同士を実線で結ぶ
                for (let i = 0; i < tempAngleDragPoints.length - 1; i++) {
                  const p1 = points.find(p => p.id === tempAngleDragPoints[i]);
                  const p2 = points.find(p => p.id === tempAngleDragPoints[i + 1]);
                  if (p1 && p2) {
                    lines.push(
                      <line
                        key={`angle-line-${i}`}
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke="#a855f7"
                        strokeWidth={2}
                        style={{ pointerEvents: 'none' }}
                      />
                    );
                  }
                }

                // ドラッグ中の仮の線
                if (isDraggingAngle && tempAngleMousePos && tempAngleDragPoints.length > 0) {
                  const lastPoint = points.find(p => p.id === tempAngleDragPoints[tempAngleDragPoints.length - 1]);
                  if (lastPoint) {
                    lines.push(
                      <line
                        key="angle-temp-line"
                        x1={lastPoint.x}
                        y1={lastPoint.y}
                        x2={tempAngleMousePos.x}
                        y2={tempAngleMousePos.y}
                        stroke="#a855f7"
                        strokeWidth={2}
                        strokeDasharray="5,5"
                        style={{ pointerEvents: 'none' }}
                      />
                    );
                  }
                }

                return <g>{lines}</g>;
              })()}

              {/* 制約マークを描画 */}
              {(() => {
                // 等長制約をグループ化（各制約を独立したグループとして扱う）
                const eqLengthGroups: Constraint[][] = [];
                const eqLengthProcessed = new Set<string>();

                constraints.filter(c => c.type === 'eqLength').forEach(c => {
                  if (eqLengthProcessed.has(c.id)) return;
                  const group = [c];
                  eqLengthProcessed.add(c.id);
                  eqLengthGroups.push(group);
                });

                // 等角制約をグループ化
                const eqAngleGroups: Constraint[][] = [];
                const eqAngleProcessed = new Set<string>();

                constraints.filter(c => c.type === 'eqAngle').forEach(c => {
                  if (eqAngleProcessed.has(c.id)) return;
                  const group = [c];
                  eqAngleProcessed.add(c.id);
                  eqAngleGroups.push(group);
                });

                return constraints.map(constraint => {
                  if (constraint.elementIds.length !== 2) return null;

                  const color = constraint.satisfied ? '#10b981' : '#ef4444'; // 緑 or 赤

                  // 等角制約の場合
                  if (constraint.type === 'eqAngle') {
                    const angle1 = angles.find(a => a.id === constraint.elementIds[0]);
                    const angle2 = angles.find(a => a.id === constraint.elementIds[1]);
                    if (!angle1 || !angle2) return null;

                    const a1v = points.find(p => p.id === angle1.vertexId);
                    const a1p1 = points.find(p => p.id === angle1.point1Id);
                    const a1p2 = points.find(p => p.id === angle1.point2Id);
                    const a2v = points.find(p => p.id === angle2.vertexId);
                    const a2p1 = points.find(p => p.id === angle2.point1Id);
                    const a2p2 = points.find(p => p.id === angle2.point2Id);
                    if (!a1v || !a1p1 || !a1p2 || !a2v || !a2p1 || !a2p2) return null;

                    const isTempHighlight = tempAngleId === angle1.id || tempAngleId === angle2.id;

                    // グループインデックスを取得（1からカウント）
                    const groupIndex = eqAngleGroups.findIndex(g => g.some(c => c.id === constraint.id)) + 1;

                    // 弧を描画する関数
                    const drawAngleArc = (vertex: Point, p1: Point, p2: Point, key: string) => {
                      const radius = 20;

                      // 頂点からp1、p2への角度を計算
                      const angle1 = Math.atan2(p1.y - vertex.y, p1.x - vertex.x);
                      const angle2 = Math.atan2(p2.y - vertex.y, p2.x - vertex.x);

                      // 開始点と終了点を計算
                      const x1 = vertex.x + radius * Math.cos(angle1);
                      const y1 = vertex.y + radius * Math.sin(angle1);
                      const x2 = vertex.x + radius * Math.cos(angle2);
                      const y2 = vertex.y + radius * Math.sin(angle2);

                      // 角度差を計算（常に小さい方の角を取る）
                      let angleDiff = angle2 - angle1;
                      if (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
                      if (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;
                      const largeArcFlag = Math.abs(angleDiff) > Math.PI ? 1 : 0;
                      const sweepFlag = angleDiff > 0 ? 1 : 0;

                      return (
                        <path
                          key={key}
                          d={`M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} ${sweepFlag} ${x2} ${y2}`}
                          fill="none"
                          stroke="black"
                          strokeWidth={1.5}
                        />
                      );
                    };

                    // 角度に対して垂直に交わる短い棒（ティックマーク）を描画
                    const drawAngleTicks = (vertex: Point, p1: Point, p2: Point, keyPrefix: string) => {
                      const arcRadius = 20; // 弧の半径

                      // 頂点からp1、p2への角度を計算
                      const angle1 = Math.atan2(p1.y - vertex.y, p1.x - vertex.x);
                      const angle2 = Math.atan2(p2.y - vertex.y, p2.x - vertex.x);

                      // 角の二等分線の角度を計算
                      let angleDiff = angle2 - angle1;
                      if (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
                      if (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;
                      const bisectorAngle = angle1 + angleDiff / 2;

                      const ticks = [];
                      const tickLength = 8; // ティックの長さ
                      const tickSpacing = 4; // ティック間の間隔（弧に沿った方向、角度）

                      for (let i = 0; i < groupIndex; i++) {
                        // 弧に沿ったオフセット（中央から左右に配置）
                        const angleOffset = (i - (groupIndex - 1) / 2) * (tickSpacing * Math.PI / 180);
                        const tickAngle = bisectorAngle + angleOffset;

                        // 弧上の点を計算
                        const arcX = vertex.x + arcRadius * Math.cos(tickAngle);
                        const arcY = vertex.y + arcRadius * Math.sin(tickAngle);

                        // ティックの方向（弧に対して垂直＝放射方向）
                        const tickDx = Math.cos(tickAngle);
                        const tickDy = Math.sin(tickAngle);

                        ticks.push(
                          <line
                            key={`${keyPrefix}-tick-${i}`}
                            x1={arcX - tickDx * tickLength / 2}
                            y1={arcY - tickDy * tickLength / 2}
                            x2={arcX + tickDx * tickLength / 2}
                            y2={arcY + tickDy * tickLength / 2}
                            stroke={isTempHighlight ? '#a855f7' : color}
                            strokeWidth={2.5}
                          />
                        );
                      }

                      return ticks;
                    };

                    // 両方の角に弧とティックマークを描画
                    const elements = [
                      drawAngleArc(a1v, a1p1, a1p2, 'arc-a1'),
                      drawAngleArc(a2v, a2p1, a2p2, 'arc-a2'),
                      ...drawAngleTicks(a1v, a1p1, a1p2, 'a1'),
                      ...drawAngleTicks(a2v, a2p1, a2p2, 'a2')
                    ];

                    return (
                      <g
                        key={constraint.id}
                        onContextMenu={(e) => handleConstraintRightClick(e, constraint.id)}
                        style={{ cursor: TOOL_CURSORS.delete }}
                      >
                        {elements}
                      </g>
                    );
                  }

                  // 線分制約の場合
                  const seg1 = segments.find(s => s.id === constraint.elementIds[0]);
                  const seg2 = segments.find(s => s.id === constraint.elementIds[1]);
                  if (!seg1 || !seg2) return null;

                  const seg1p1 = points.find(p => p.id === seg1.pointId1);
                  const seg1p2 = points.find(p => p.id === seg1.pointId2);
                  const seg2p1 = points.find(p => p.id === seg2.pointId1);
                  const seg2p2 = points.find(p => p.id === seg2.pointId2);
                  if (!seg1p1 || !seg1p2 || !seg2p1 || !seg2p2) return null;

                  // 線分の中点
                  const mid1x = (seg1p1.x + seg1p2.x) / 2;
                  const mid1y = (seg1p1.y + seg1p2.y) / 2;
                  const mid2x = (seg2p1.x + seg2p2.x) / 2;
                  const mid2y = (seg2p1.y + seg2p2.y) / 2;

                  // 線分の方向ベクトルを計算（垂直線を引くため）
                  const dx1 = seg1p2.x - seg1p1.x;
                  const dy1 = seg1p2.y - seg1p1.y;
                  const len1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
                  const perpDx1 = -dy1 / len1;
                  const perpDy1 = dx1 / len1;

                  const dx2 = seg2p2.x - seg2p1.x;
                  const dy2 = seg2p2.y - seg2p1.y;
                  const len2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
                  const perpDx2 = -dy2 / len2;
                  const perpDy2 = dx2 / len2;

                  const isTempHighlight = tempConstraintSegment === seg1.id || tempConstraintSegment === seg2.id;

                  return (
                    <g
                      key={constraint.id}
                      onContextMenu={(e) => handleConstraintRightClick(e, constraint.id)}
                      style={{ cursor: TOOL_CURSORS.delete }}
                    >
                      {constraint.type === 'eqLength' && (() => {
                        // グループインデックスを取得（1からカウント）
                        const groupIndex = eqLengthGroups.findIndex(g => g.some(c => c.id === constraint.id)) + 1;

                        // 複数のティックマークを描画（線分を横切る方向に）
                        const ticks = [];
                        const tickSpacing = 5; // ティック間の間隔（線分に沿った方向）
                        const tickLength = 10; // ティックの長さ（線分に垂直）

                        for (let i = 0; i < groupIndex; i++) {
                          // 線分に沿った方向のオフセット（中央から左右に配置）
                          const alongOffset = (i - (groupIndex - 1) / 2) * tickSpacing;

                          // seg1のティック（線分を横切る）
                          const seg1centerX = mid1x + (dx1 / len1) * alongOffset;
                          const seg1centerY = mid1y + (dy1 / len1) * alongOffset;
                          ticks.push(
                            <line
                              key={`seg1-tick-${i}`}
                              x1={seg1centerX - perpDx1 * tickLength / 2}
                              y1={seg1centerY - perpDy1 * tickLength / 2}
                              x2={seg1centerX + perpDx1 * tickLength / 2}
                              y2={seg1centerY + perpDy1 * tickLength / 2}
                              stroke={isTempHighlight ? '#fbbf24' : color}
                              strokeWidth={2.5}
                            />
                          );

                          // seg2のティック（線分を横切る）
                          const seg2centerX = mid2x + (dx2 / len2) * alongOffset;
                          const seg2centerY = mid2y + (dy2 / len2) * alongOffset;
                          ticks.push(
                            <line
                              key={`seg2-tick-${i}`}
                              x1={seg2centerX - perpDx2 * tickLength / 2}
                              y1={seg2centerY - perpDy2 * tickLength / 2}
                              x2={seg2centerX + perpDx2 * tickLength / 2}
                              y2={seg2centerY + perpDy2 * tickLength / 2}
                              stroke={isTempHighlight ? '#fbbf24' : color}
                              strokeWidth={2.5}
                            />
                          );
                        }

                        return ticks;
                      })()}
                      {constraint.type === 'perpendicular' && (() => {
                        // 2つの線分の交点を計算（延長線上の交点）
                        // 線分1: seg1p1 + t1 * (dx1, dy1)
                        // 線分2: seg2p1 + t2 * (dx2, dy2)
                        const det = dx1 * (-dy2) - dy1 * (-dx2);
                        if (Math.abs(det) < 0.001) {
                          // 平行（交点なし）
                          return null;
                        }

                        const t1 = ((seg2p1.x - seg1p1.x) * (-dy2) - (seg2p1.y - seg1p1.y) * (-dx2)) / det;
                        const t2 = ((seg2p1.x - seg1p1.x) * (-dy1) - (seg2p1.y - seg1p1.y) * (-dx1)) / det;

                        const intersectX = seg1p1.x + t1 * dx1;
                        const intersectY = seg1p1.y + t1 * dy1;

                        // 交点が線分上にあるかどうかを判定（tが0~1の範囲内）
                        const isOnSeg1 = t1 >= -0.01 && t1 <= 1.01;
                        const isOnSeg2 = t2 >= -0.01 && t2 <= 1.01;

                        // 2つの線分の正規化された方向ベクトル
                        let dir1x = dx1 / len1;
                        let dir1y = dy1 / len1;
                        let dir2x = dx2 / len2;
                        let dir2y = dy2 / len2;

                        // 平行四辺形を線分がない側に表示するため、方向を調整
                        // t >= 0の場合、交点は線分側にあるので方向を反転して反対側に表示
                        if (t1 >= 0) {
                          dir1x = -dir1x;
                          dir1y = -dir1y;
                        }
                        if (t2 >= 0) {
                          dir2x = -dir2x;
                          dir2y = -dir2y;
                        }

                        // 制約が満たされているかで色を決定
                        const markColor = constraint.satisfied ? '#22c55e' : (isTempHighlight ? '#fbbf24' : color);

                        // 小さな正方形（平行四辺形）のサイズ
                        const squareSize = 10;

                        // 平行四辺形の4つの頂点を計算
                        const corner1x = intersectX;
                        const corner1y = intersectY;
                        const corner2x = intersectX + dir1x * squareSize;
                        const corner2y = intersectY + dir1y * squareSize;
                        const corner3x = intersectX + dir1x * squareSize + dir2x * squareSize;
                        const corner3y = intersectY + dir1y * squareSize + dir2y * squareSize;
                        const corner4x = intersectX + dir2x * squareSize;
                        const corner4y = intersectY + dir2y * squareSize;

                        return (
                          <>
                            {/* 補助線（線分が交点に達していない場合のみ） */}
                            {!isOnSeg1 && (
                              <line
                                x1={t1 < 0 ? seg1p1.x : seg1p2.x}
                                y1={t1 < 0 ? seg1p1.y : seg1p2.y}
                                x2={intersectX}
                                y2={intersectY}
                                stroke={markColor}
                                strokeWidth={1}
                                strokeDasharray="4,4"
                                opacity={0.6}
                              />
                            )}
                            {!isOnSeg2 && (
                              <line
                                x1={t2 < 0 ? seg2p1.x : seg2p2.x}
                                y1={t2 < 0 ? seg2p1.y : seg2p2.y}
                                x2={intersectX}
                                y2={intersectY}
                                stroke={markColor}
                                strokeWidth={1}
                                strokeDasharray="4,4"
                                opacity={0.6}
                              />
                            )}

                            {/* 小さな平行四辺形 */}
                            <path
                              d={`M ${corner1x} ${corner1y} L ${corner2x} ${corner2y} L ${corner3x} ${corner3y} L ${corner4x} ${corner4y} Z`}
                              fill="none"
                              stroke={markColor}
                              strokeWidth={2}
                            />
                          </>
                        );
                      })()}
                      {constraint.type === 'parallel' && (() => {
                        // 平行マーク：線分に対して斜めに2本の短い線
                        const marks = [];
                        const markLength = 12;
                        const markSpacing = 4;
                        // 斜め方向（線分方向 + 垂直方向の合成、45度風）
                        const slantDx1 = (dx1 / len1 + perpDx1) / Math.sqrt(2);
                        const slantDy1 = (dy1 / len1 + perpDy1) / Math.sqrt(2);
                        const slantDx2 = (dx2 / len2 + perpDx2) / Math.sqrt(2);
                        const slantDy2 = (dy2 / len2 + perpDy2) / Math.sqrt(2);

                        // seg1の平行マーク（2本の斜め線）
                        for (let i = 0; i < 2; i++) {
                          const offset = (i - 0.5) * markSpacing;
                          const centerX = mid1x + perpDx1 * offset;
                          const centerY = mid1y + perpDy1 * offset;
                          marks.push(
                            <line
                              key={`seg1-parallel-${i}`}
                              x1={centerX - slantDx1 * markLength / 2}
                              y1={centerY - slantDy1 * markLength / 2}
                              x2={centerX + slantDx1 * markLength / 2}
                              y2={centerY + slantDy1 * markLength / 2}
                              stroke={isTempHighlight ? '#fbbf24' : color}
                              strokeWidth={2.5}
                            />
                          );
                        }

                        // seg2の平行マーク（2本の斜め線）
                        for (let i = 0; i < 2; i++) {
                          const offset = (i - 0.5) * markSpacing;
                          const centerX = mid2x + perpDx2 * offset;
                          const centerY = mid2y + perpDy2 * offset;
                          marks.push(
                            <line
                              key={`seg2-parallel-${i}`}
                              x1={centerX - slantDx2 * markLength / 2}
                              y1={centerY - slantDy2 * markLength / 2}
                              x2={centerX + slantDx2 * markLength / 2}
                              y2={centerY + slantDy2 * markLength / 2}
                              stroke={isTempHighlight ? '#fbbf24' : color}
                              strokeWidth={2.5}
                            />
                          );
                        }

                        return marks;
                      })()}
                    </g>
                  );
                });
              })()}

              {/* スナップガイド（ドラッグ中のスナップ位置） */}
              {snapPosition && (
                <g>
                  <circle
                    cx={snapPosition.x}
                    cy={snapPosition.y}
                    r={12}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth={3}
                    strokeDasharray="4,4"
                  />
                  <circle
                    cx={snapPosition.x}
                    cy={snapPosition.y}
                    r={6}
                    fill="#10b981"
                    opacity={0.3}
                  />
                </g>
              )}

              {/* 点を描画 */}
              {points.map(point => {
                const isSelected = selectedPointIds.has(point.id);
                const isTemp = tempSegmentStart === point.id;
                const isTempAngle = tempAnglePoints.includes(point.id) || tempAngleDragPoints.includes(point.id);
                const isTempCircle = tempCircleCenter === point.id;
                const isEditing = editingPointId === point.id;

                return (
                  <g key={point.id}>
                    {/* 点の円 */}
                    <circle
                      cx={point.x}
                      cy={point.y}
                      r={8}
                      fill={isSelected ? '#3b82f6' : isTempAngle ? '#a855f7' : isTempCircle ? '#06b6d4' : isTemp ? '#fbbf24' : '#fff'}
                      stroke={isSelected ? '#1e40af' : isTempAngle ? '#7e22ce' : isTempCircle ? '#0891b2' : isTemp ? '#f59e0b' : '#374151'}
                      strokeWidth={2}
                      style={{
                        cursor:
                          isDraggingPoint && draggedPointId === point.id ? 'grabbing' :
                          currentTool === 'select' ? 'grab' :
                          TOOL_CURSORS[currentTool]
                      }}
                      onMouseDown={e => handlePointMouseDown(e, point.id)}
                      onDoubleClick={e => handlePointDoubleClick(e, point)}
                    />

                    {/* 点のラベル */}
                    {isEditing ? (
                      <foreignObject x={point.x + 12} y={point.y - 10} width="40" height="24">
                        <input
                          autoFocus
                          type="text"
                          value={editingLabel}
                          onChange={e => setEditingLabel(e.target.value)}
                          onBlur={handleLabelChange}
                          onKeyDown={e => {
                            if (e.key === 'Enter') handleLabelChange();
                            if (e.key === 'Escape') {
                              setEditingPointId(null);
                              setEditingLabel('');
                            }
                          }}
                          style={{
                            width: '100%',
                            fontSize: 14,
                            fontWeight: 'bold',
                            border: '1px solid #3b82f6',
                            borderRadius: 2,
                            padding: 2,
                            textTransform: 'uppercase'
                          }}
                          maxLength={1}
                        />
                      </foreignObject>
                    ) : (
                      <text
                        x={point.x + 12}
                        y={point.y + 5}
                        fill="#374151"
                        fontSize="14"
                        fontWeight="bold"
                        style={{ pointerEvents: 'none' }}
                      >
                        {point.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* ヘルプテキスト */}
            <div
              style={{
                position: 'absolute',
                bottom: 8,
                left: 8,
                backgroundColor: 'rgba(255,255,255,0.9)',
                padding: '6px 10px',
                borderRadius: 4,
                fontSize: 12,
                color: '#6b7280',
                border: '1px solid #e5e7eb'
              }}
            >
              {currentTool === 'addPoint' && 'クリックで点を追加'}
              {currentTool === 'addSegment' && '点をドラッグして別の点に着地させて線分を作成'}
              {currentTool === 'select' && '点をドラッグで移動、何もない場所でドラッグするとパン、ダブルクリックで名前編集'}
              {currentTool === 'delete' && '点や線分をクリックで削除'}
              {currentTool === 'eqLength' && (tempConstraintSegment ? '2つ目の線分をクリック（等長制約）' : '1つ目の線分をクリック（等長制約）')}
              {currentTool === 'perpendicular' && (tempConstraintSegment ? '2つ目の線分をクリック（垂直制約）' : '1つ目の線分をクリック（垂直制約）')}
              {currentTool === 'parallel' && (tempConstraintSegment ? '2つ目の線分をクリック（平行制約）' : '1つ目の線分をクリック（平行制約）')}
              {currentTool === 'eqAngle' && !tempAngleId && !isDraggingAngle && '1つ目の角：始点から頂点を通過して終点までドラッグ'}
              {currentTool === 'eqAngle' && !tempAngleId && isDraggingAngle && tempAngleDragPoints.length === 1 && '1つ目の角：頂点を通過中...'}
              {currentTool === 'eqAngle' && !tempAngleId && isDraggingAngle && tempAngleDragPoints.length === 2 && '1つ目の角：終点で離す'}
              {currentTool === 'eqAngle' && tempAngleId && !isDraggingAngle && '2つ目の角：始点から頂点を通過して終点までドラッグ'}
              {currentTool === 'eqAngle' && tempAngleId && isDraggingAngle && tempAngleDragPoints.length === 1 && '2つ目の角：頂点を通過中...'}
              {currentTool === 'eqAngle' && tempAngleId && isDraggingAngle && tempAngleDragPoints.length === 2 && '2つ目の角：終点で離す'}
              {currentTool === 'addCircle' && (tempCircleCenter ? '通る点または接する線分をクリック（円）' : '中心点をクリック（円）')}
              {currentTool === 'eqRadius' && (tempConstraintCircle ? '2つ目の円をクリック（等半径制約）' : '1つ目の円をクリック（等半径制約）')}
            </div>

            {/* デバッグ情報 */}
            <div style={{
              marginTop: 8,
              padding: '8px 12px',
              background: 'rgba(0,0,0,0.05)',
              borderRadius: 4,
              fontSize: 11,
              fontFamily: 'monospace',
              lineHeight: 1.6
            }}>
              <div>制約: {constraints.map(c =>
                `${c.type}(${c.satisfied ? '✓' : '✗'})`
              ).join(', ') || 'なし'}</div>
              <div>角: {angles.map(a => {
                const p1 = points.find(p => p.id === a.point1Id);
                const pv = points.find(p => p.id === a.vertexId);
                const p2 = points.find(p => p.id === a.point2Id);
                return `∠${p1?.label || '?'}${pv?.label || '?'}${p2?.label || '?'}`;
              }).join(', ') || 'なし'}</div>
            </div>
          </div>

          {/* リサイズハンドル */}
          <div
            onMouseDown={handleResizeMouseDown}
            style={{
              position: 'absolute',
              right: 0,
              bottom: 0,
              width: 16,
              height: 16,
              cursor: 'nwse-resize',
              background: 'linear-gradient(135deg, transparent 50%, #3b82f6 50%)',
              borderBottomRightRadius: 6
            }}
          />
        </>
      )}
    </div>
  );
};

export default GeometryEditor;
