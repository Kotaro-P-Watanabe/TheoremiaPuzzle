// puzzle/src/components/geometryTypes.ts

export interface Point {
  id: string;
  x: number;
  y: number;
  label: string; // A-Z
}

export interface Segment {
  id: string;
  pointId1: string;
  pointId2: string;
}

export interface Constraint {
  id: string;
  type: 'eqLength' | 'eqAngle' | 'perpendicular' | 'parallel' | 'eqRadius';
  elementIds: string[]; // 関連する要素のID（線分ID、角ID、または円ID）
  satisfied: boolean; // 制約が満たされているか
}

// 角の定義（3点で表現：vertex が頂点）
export interface Angle {
  id: string;
  point1Id: string; // 始点
  vertexId: string; // 頂点
  point2Id: string; // 終点
}

// 円の定義
export interface Circle {
  id: string;
  type: 'centerAndPoint' | 'centerAndTangent';
  centerId: string; // 中心点のID
  // type='centerAndPoint'の場合
  radiusPointId?: string; // 通る点のID
  // type='centerAndTangent'の場合
  tangentSegmentId?: string; // 接する線分のID
}

export type GeometryElement = Point | Segment | Circle;

// ユーティリティ関数
export function isPoint(element: GeometryElement): element is Point {
  return 'x' in element && 'y' in element;
}

export function isSegment(element: GeometryElement): element is Segment {
  return 'pointId1' in element && 'pointId2' in element;
}

export function isCircle(element: GeometryElement): element is Circle {
  return 'centerId' in element && 'type' in element;
}

// 円の半径を計算
export function getCircleRadius(
  circle: Circle,
  points: Point[],
  segments: Segment[]
): number | null {
  const center = points.find(p => p.id === circle.centerId);
  if (!center) return null;

  if (circle.type === 'centerAndPoint' && circle.radiusPointId) {
    const radiusPoint = points.find(p => p.id === circle.radiusPointId);
    if (!radiusPoint) return null;
    return distance(center, radiusPoint);
  } else if (circle.type === 'centerAndTangent' && circle.tangentSegmentId) {
    const segment = segments.find(s => s.id === circle.tangentSegmentId);
    if (!segment) return null;
    const p1 = points.find(p => p.id === segment.pointId1);
    const p2 = points.find(p => p.id === segment.pointId2);
    if (!p1 || !p2) return null;

    // 点から線分への距離を計算
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 0.001) return null;

    const t = ((center.x - p1.x) * dx + (center.y - p1.y) * dy) / (len * len);
    const projX = p1.x + t * dx;
    const projY = p1.y + t * dy;
    return distance(center, { id: '', x: projX, y: projY, label: '' });
  }

  return null;
}

// 点間の距離を計算
export function distance(p1: Point, p2: Point): number {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return Math.sqrt(dx * dx + dy * dy);
}

// 点が他の点の近くにあるかチェック（スナップ判定用）
export function isNearPoint(p1: Point, p2: Point, threshold: number = 10): boolean {
  return distance(p1, p2) < threshold;
}

// 使用可能な次のラベルを取得（A-Z）
export function getNextLabel(usedLabels: Set<string>): string {
  for (let i = 0; i < 26; i++) {
    const label = String.fromCharCode(65 + i); // A=65
    if (!usedLabels.has(label)) return label;
  }
  return '?'; // すべて使用済み
}

// ベクトルの計算
export function vector(from: Point, to: Point): { x: number; y: number } {
  return { x: to.x - from.x, y: to.y - from.y };
}

// ベクトルの長さ
export function vectorLength(v: { x: number; y: number }): number {
  return Math.sqrt(v.x * v.x + v.y * v.y);
}

// ベクトルの内積
export function dotProduct(v1: { x: number; y: number }, v2: { x: number; y: number }): number {
  return v1.x * v2.x + v1.y * v2.y;
}

// 2つのベクトルがなす角（ラジアン）
export function angleBetweenVectors(v1: { x: number; y: number }, v2: { x: number; y: number }): number {
  const len1 = vectorLength(v1);
  const len2 = vectorLength(v2);
  if (len1 === 0 || len2 === 0) return 0;
  const cos = dotProduct(v1, v2) / (len1 * len2);
  return Math.acos(Math.max(-1, Math.min(1, cos))); // clamp to [-1, 1]
}

// 角度の計算（3点から）
export function calculateAngle(p1: Point, vertex: Point, p2: Point): number {
  const v1 = vector(vertex, p1);
  const v2 = vector(vertex, p2);
  return angleBetweenVectors(v1, v2);
}

// 線分の長さ
export function segmentLength(p1: Point, p2: Point): number {
  return distance(p1, p2);
}

// 2つの線分が垂直かチェック（誤差許容）
export function isPerpendicular(seg1p1: Point, seg1p2: Point, seg2p1: Point, seg2p2: Point, tolerance: number = 0.1): boolean {
  const v1 = vector(seg1p1, seg1p2);
  const v2 = vector(seg2p1, seg2p2);
  const angle = angleBetweenVectors(v1, v2);
  const perpendicularAngle = Math.PI / 2;
  return Math.abs(angle - perpendicularAngle) < tolerance;
}

// 2つの線分が平行かチェック（誤差許容）
export function isParallel(seg1p1: Point, seg1p2: Point, seg2p1: Point, seg2p2: Point, tolerance: number = 0.1): boolean {
  const v1 = vector(seg1p1, seg1p2);
  const v2 = vector(seg2p1, seg2p2);
  const angle = angleBetweenVectors(v1, v2);
  return angle < tolerance || Math.abs(angle - Math.PI) < tolerance;
}

// 制約の充足判定（ヒステリシス付き）
// ヒステリシス：一度満たされた制約は、より大きな誤差まで許容する
const LENGTH_TOLERANCE_ON = 3; // 制約を満たすと判定する閾値（ピクセル）
const LENGTH_TOLERANCE_OFF = 15; // 制約が解除される閾値（ピクセル）
const ANGLE_TOLERANCE_ON = 10 * Math.PI / 180; // 制約を満たすと判定する閾値（ラジアン、10度 = スナップ閾値と同じ）
const ANGLE_TOLERANCE_OFF = 10 * Math.PI / 180; // 制約が解除される閾値（ラジアン、10度）

export function checkConstraintSatisfied(
  constraint: Constraint,
  points: Point[],
  segments: Segment[],
  angles: Angle[],
  circles: Circle[]
): boolean {
  // ヒステリシス：現在の状態によって異なる閾値を使用
  const lengthTol = constraint.satisfied ? LENGTH_TOLERANCE_OFF : LENGTH_TOLERANCE_ON;
  const angleTol = constraint.satisfied ? ANGLE_TOLERANCE_OFF : ANGLE_TOLERANCE_ON;

  switch (constraint.type) {
    case 'eqLength': {
      // 2つの線分の長さが等しいか
      if (constraint.elementIds.length !== 2) return false;
      const seg1 = segments.find(s => s.id === constraint.elementIds[0]);
      const seg2 = segments.find(s => s.id === constraint.elementIds[1]);
      if (!seg1 || !seg2) return false;

      const seg1p1 = points.find(p => p.id === seg1.pointId1);
      const seg1p2 = points.find(p => p.id === seg1.pointId2);
      const seg2p1 = points.find(p => p.id === seg2.pointId1);
      const seg2p2 = points.find(p => p.id === seg2.pointId2);
      if (!seg1p1 || !seg1p2 || !seg2p1 || !seg2p2) return false;

      const len1 = segmentLength(seg1p1, seg1p2);
      const len2 = segmentLength(seg2p1, seg2p2);
      const diff = Math.abs(len1 - len2);
      const result = diff < lengthTol;
      return result;
    }

    case 'eqAngle': {
      // 2つの角の大きさが等しいか（スナップ条件と同じチェック）
      if (constraint.elementIds.length !== 2) return false;
      const angle1 = angles.find(a => a.id === constraint.elementIds[0]);
      const angle2 = angles.find(a => a.id === constraint.elementIds[1]);
      if (!angle1 || !angle2) {
        return false;
      }

      const a1p1 = points.find(p => p.id === angle1.point1Id);
      const a1v = points.find(p => p.id === angle1.vertexId);
      const a1p2 = points.find(p => p.id === angle1.point2Id);
      const a2p1 = points.find(p => p.id === angle2.point1Id);
      const a2v = points.find(p => p.id === angle2.vertexId);
      const a2p2 = points.find(p => p.id === angle2.point2Id);
      if (!a1p1 || !a1v || !a1p2 || !a2p1 || !a2v || !a2p2) {
        return false;
      }

      // スナップ閾値（スナップと同じ値を使用）
      const angleSnapThresholdDeg = 10;
      const angleSnapThresholdPx = 12.5;

      // 現在の状態での角度差をチェック
      const ang1 = calculateAngle(a1p1, a1v, a1p2);
      const ang2 = calculateAngle(a2p1, a2v, a2p2);
      const currentAngleDiff = Math.abs(ang1 - ang2);
      const currentAngleDiffDeg = currentAngleDiff * 180 / Math.PI;

      // 角度差が閾値を超えている場合は満たされていない
      if (currentAngleDiffDeg >= angleSnapThresholdDeg) return false;

      // スナップ位置までのピクセル距離をチェック
      const snapResult = snapToEqAngle(angle1.point1Id, a1p1.x, a1p1.y, constraint, points, angles);

      if (!snapResult) return false;

      // スナップ距離が閾値以下なら満たされている
      return snapResult.distance < angleSnapThresholdPx;
    }

    case 'perpendicular': {
      // 2つの線分が垂直か
      if (constraint.elementIds.length !== 2) return false;
      const seg1 = segments.find(s => s.id === constraint.elementIds[0]);
      const seg2 = segments.find(s => s.id === constraint.elementIds[1]);
      if (!seg1 || !seg2) return false;

      const seg1p1 = points.find(p => p.id === seg1.pointId1);
      const seg1p2 = points.find(p => p.id === seg1.pointId2);
      const seg2p1 = points.find(p => p.id === seg2.pointId1);
      const seg2p2 = points.find(p => p.id === seg2.pointId2);
      if (!seg1p1 || !seg1p2 || !seg2p1 || !seg2p2) return false;

      // 現在の状態での角度差をチェック
      const dx1 = seg1p2.x - seg1p1.x;
      const dy1 = seg1p2.y - seg1p1.y;
      const dx2 = seg2p2.x - seg2p1.x;
      const dy2 = seg2p2.y - seg2p1.y;

      const len1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
      const len2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);

      if (len1 < 0.001 || len2 < 0.001) return false;

      // 内積から角度を計算（内積=0なら垂直）
      const dotProduct = (dx1 * dx2 + dy1 * dy2) / (len1 * len2);
      const angle = Math.acos(Math.max(-1, Math.min(1, Math.abs(dotProduct))));
      const angleDeg = angle * 180 / Math.PI;
      const currentAngleDiffFrom90 = Math.abs(90 - angleDeg);

      // 角度差が1度未満なら垂直と判定（スナップされている状態）
      return currentAngleDiffFrom90 < 1;
    }

    case 'parallel': {
      // 2つの線分が平行か
      if (constraint.elementIds.length !== 2) return false;
      const seg1 = segments.find(s => s.id === constraint.elementIds[0]);
      const seg2 = segments.find(s => s.id === constraint.elementIds[1]);
      if (!seg1 || !seg2) return false;

      const seg1p1 = points.find(p => p.id === seg1.pointId1);
      const seg1p2 = points.find(p => p.id === seg1.pointId2);
      const seg2p1 = points.find(p => p.id === seg2.pointId1);
      const seg2p2 = points.find(p => p.id === seg2.pointId2);
      if (!seg1p1 || !seg1p2 || !seg2p1 || !seg2p2) return false;

      // 現在の状態での角度差をチェック
      const dx1 = seg1p2.x - seg1p1.x;
      const dy1 = seg1p2.y - seg1p1.y;
      const dx2 = seg2p2.x - seg2p1.x;
      const dy2 = seg2p2.y - seg2p1.y;

      const len1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
      const len2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);

      if (len1 < 0.001 || len2 < 0.001) return false;

      // 外積を使って平行度を計算（外積=0なら平行）
      const crossProduct = Math.abs(dx1 * dy2 - dy1 * dx2) / (len1 * len2);
      const angleDiffFromParallel = Math.asin(Math.min(1, crossProduct)) * 180 / Math.PI;

      // 角度差が1度未満なら平行と判定（スナップされている状態）
      return angleDiffFromParallel < 1;
    }

    case 'eqRadius': {
      // 2つの円の半径が等しいか
      if (constraint.elementIds.length !== 2) return false;
      const circle1 = circles.find(c => c.id === constraint.elementIds[0]);
      const circle2 = circles.find(c => c.id === constraint.elementIds[1]);
      if (!circle1 || !circle2) return false;

      // 円1の半径を計算
      const center1 = points.find(p => p.id === circle1.centerId);
      if (!center1) return false;

      let radius1 = 0;
      if (circle1.type === 'centerAndPoint' && circle1.radiusPointId) {
        const radiusPoint1 = points.find(p => p.id === circle1.radiusPointId);
        if (!radiusPoint1) return false;
        radius1 = distance(center1, radiusPoint1);
      } else if (circle1.type === 'centerAndTangent' && circle1.tangentSegmentId) {
        const segment1 = segments.find(s => s.id === circle1.tangentSegmentId);
        if (!segment1) return false;
        const p1 = points.find(p => p.id === segment1.pointId1);
        const p2 = points.find(p => p.id === segment1.pointId2);
        if (!p1 || !p2) return false;

        // 点から線分への距離を計算
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.sqrt(dx * dx + dy * dy);
        if (len < 0.001) return false;

        const t = ((center1.x - p1.x) * dx + (center1.y - p1.y) * dy) / (len * len);
        const projX = p1.x + t * dx;
        const projY = p1.y + t * dy;
        radius1 = distance(center1, { id: '', x: projX, y: projY, label: '' });
      }

      // 円2の半径を計算
      const center2 = points.find(p => p.id === circle2.centerId);
      if (!center2) return false;

      let radius2 = 0;
      if (circle2.type === 'centerAndPoint' && circle2.radiusPointId) {
        const radiusPoint2 = points.find(p => p.id === circle2.radiusPointId);
        if (!radiusPoint2) return false;
        radius2 = distance(center2, radiusPoint2);
      } else if (circle2.type === 'centerAndTangent' && circle2.tangentSegmentId) {
        const segment2 = segments.find(s => s.id === circle2.tangentSegmentId);
        if (!segment2) return false;
        const p1 = points.find(p => p.id === segment2.pointId1);
        const p2 = points.find(p => p.id === segment2.pointId2);
        if (!p1 || !p2) return false;

        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.sqrt(dx * dx + dy * dy);
        if (len < 0.001) return false;

        const t = ((center2.x - p1.x) * dx + (center2.y - p1.y) * dy) / (len * len);
        const projX = p1.x + t * dx;
        const projY = p1.y + t * dy;
        radius2 = distance(center2, { id: '', x: projX, y: projY, label: '' });
      }

      const diff = Math.abs(radius1 - radius2);
      return diff < lengthTol;
    }

    default:
      return false;
  }
}

// スナップ機能：制約を満たすための点の位置を計算
export interface SnapResult {
  x: number;
  y: number;
  constraint: Constraint;
  distance: number; // 元の位置からの距離（ピクセル）
  angleDiff?: number; // 角度差（度）- 等角制約の場合のみ
}

// 等長制約を満たす位置を計算
export function snapToEqLength(
  movingPointId: string,
  currentX: number,
  currentY: number,
  constraint: Constraint,
  points: Point[],
  segments: Segment[]
): SnapResult | null {
  // movingPointを含む線分を見つける
  const movingSeg = segments.find(
    s =>
      (s.pointId1 === movingPointId || s.pointId2 === movingPointId) &&
      constraint.elementIds.includes(s.id)
  );
  if (!movingSeg) return null;

  // もう一方の線分
  const targetSegId = constraint.elementIds.find(id => id !== movingSeg.id);
  const targetSeg = segments.find(s => s.id === targetSegId);
  if (!targetSeg) return null;

  // 目標の長さ
  const tp1 = points.find(p => p.id === targetSeg.pointId1);
  const tp2 = points.find(p => p.id === targetSeg.pointId2);
  if (!tp1 || !tp2) return null;
  const targetLength = segmentLength(tp1, tp2);

  // 固定点（動かない方の点）
  const fixedPointId = movingSeg.pointId1 === movingPointId ? movingSeg.pointId2 : movingSeg.pointId1;
  const fixedPoint = points.find(p => p.id === fixedPointId);
  if (!fixedPoint) return null;

  // 現在位置から固定点への方向
  const dx = currentX - fixedPoint.x;
  const dy = currentY - fixedPoint.y;
  const currentDist = Math.sqrt(dx * dx + dy * dy);
  if (currentDist === 0) return null;

  // 目標長さになるように正規化
  const scale = targetLength / currentDist;
  const snapX = fixedPoint.x + dx * scale;
  const snapY = fixedPoint.y + dy * scale;

  const snapDistance = Math.sqrt((snapX - currentX) ** 2 + (snapY - currentY) ** 2);

  return {
    x: snapX,
    y: snapY,
    constraint,
    distance: snapDistance
  };
}

// 等角制約を満たす位置を計算
export function snapToEqAngle(
  movingPointId: string,
  currentX: number,
  currentY: number,
  constraint: Constraint,
  points: Point[],
  angles: Angle[]
): SnapResult | null {
  // 移動している点が含まれる角を見つける
  const movingAngleId = constraint.elementIds.find(angleId => {
    const angle = angles.find(a => a.id === angleId);
    if (!angle) return false;
    return angle.point1Id === movingPointId || angle.vertexId === movingPointId || angle.point2Id === movingPointId;
  });

  if (!movingAngleId) return null;

  const movingAngle = angles.find(a => a.id === movingAngleId);
  const targetAngleId = constraint.elementIds.find(id => id !== movingAngleId);
  const targetAngle = angles.find(a => a.id === targetAngleId);

  if (!movingAngle || !targetAngle) return null;

  // 目標角度を計算
  const ta1p1 = points.find(p => p.id === targetAngle.point1Id);
  const ta1v = points.find(p => p.id === targetAngle.vertexId);
  const ta1p2 = points.find(p => p.id === targetAngle.point2Id);
  if (!ta1p1 || !ta1v || !ta1p2) return null;

  const targetAngleValue = calculateAngle(ta1p1, ta1v, ta1p2);

  // 移動中の角の点を取得
  let vertex: Point | undefined, fixedPoint: Point | undefined, otherFixedPoint: Point | undefined;

  if (movingAngle.vertexId === movingPointId) {
    // 頂点を動かしている場合
    const p1 = points.find(p => p.id === movingAngle.point1Id);
    const p2 = points.find(p => p.id === movingAngle.point2Id);
    if (!p1 || !p2) return null;

    // 現在の頂点位置から2つの固定点への距離を計算
    const d1 = Math.sqrt((currentX - p1.x) ** 2 + (currentY - p1.y) ** 2);
    const d2 = Math.sqrt((currentX - p2.x) ** 2 + (currentY - p2.y) ** 2);

    // 2つの固定点間の距離
    const d12 = Math.sqrt((p2.x - p1.x) ** 2 + (p2.y - p1.y) ** 2);

    // 余弦定理で角度を確認: d12^2 = d1^2 + d2^2 - 2*d1*d2*cos(targetAngle)
    // これを満たすには、d1とd2を保持しつつ、角度がtargetAngleになる位置を探す

    // 2つの円の交点を求める（p1を中心とする半径d1の円と、p2を中心とする半径d2の円）
    // しかし、交点は2つあり、そのうち角度条件を満たす方を選ぶ

    // より簡単なアプローチ：現在の角度を計算し、目標角度との差を求める
    const currentPoint: Point = { id: '', x: currentX, y: currentY, label: '' };
    const currentAngleValue = calculateAngle(p1, currentPoint, p2);
    const angleDiff = Math.abs(currentAngleValue - targetAngleValue);
    const angleDiffDeg = angleDiff * 180 / Math.PI;

    // 角度差が小さい場合、現在位置を微調整して角度条件を満たす位置を計算
    // p1-vertex-p2 の角度がtargetAngleになるように頂点を配置

    // p1からp2への方向ベクトル
    const dx12 = p2.x - p1.x;
    const dy12 = p2.y - p1.y;
    const midX = (p1.x + p2.x) / 2;
    const midY = (p1.y + p2.y) / 2;

    // 2つの円の交点を計算
    // 参考: https://stackoverflow.com/questions/3349125/circle-circle-intersection-points
    if (d1 + d2 < d12 || d12 < Math.abs(d1 - d2)) {
      // 円が交わらない場合
      return null;
    }

    const a = (d1 * d1 - d2 * d2 + d12 * d12) / (2 * d12);
    const h = Math.sqrt(Math.max(0, d1 * d1 - a * a));

    const p3x = p1.x + (a / d12) * dx12;
    const p3y = p1.y + (a / d12) * dy12;

    // 2つの交点候補
    const perpX = -dy12 / d12;
    const perpY = dx12 / d12;

    const candidate1X = p3x + h * perpX;
    const candidate1Y = p3y + h * perpY;
    const candidate2X = p3x - h * perpX;
    const candidate2Y = p3y - h * perpY;

    // 各候補での角度を計算
    const angle1 = calculateAngle(p1, { id: '', x: candidate1X, y: candidate1Y, label: '' }, p2);
    const angle2 = calculateAngle(p1, { id: '', x: candidate2X, y: candidate2Y, label: '' }, p2);

    // 目標角度に近い方を選択
    const diff1 = Math.abs(angle1 - targetAngleValue);
    const diff2 = Math.abs(angle2 - targetAngleValue);

    let snapX: number, snapY: number, chosenAngle: number;
    if (diff1 < diff2) {
      snapX = candidate1X;
      snapY = candidate1Y;
      chosenAngle = angle1;
    } else {
      snapX = candidate2X;
      snapY = candidate2Y;
      chosenAngle = angle2;
    }

    // 現在位置からのピクセル距離
    const pixelDistance = Math.sqrt((snapX - currentX) ** 2 + (snapY - currentY) ** 2);

    // 角度差
    const finalAngleDiffDeg = Math.abs(chosenAngle - targetAngleValue) * 180 / Math.PI;


    return {
      x: snapX,
      y: snapY,
      constraint,
      distance: pixelDistance,
      angleDiff: finalAngleDiffDeg
    };
  } else if (movingAngle.point1Id === movingPointId) {
    // point1 を動かしている
    vertex = points.find(p => p.id === movingAngle.vertexId);
    fixedPoint = points.find(p => p.id === movingAngle.point2Id);
  } else if (movingAngle.point2Id === movingPointId) {
    // point2 を動かしている
    vertex = points.find(p => p.id === movingAngle.vertexId);
    fixedPoint = points.find(p => p.id === movingAngle.point1Id);
  } else {
    return null;
  }

  if (!vertex || !fixedPoint) return null;

  // 現在の角度を計算（仮想的な位置で）
  const currentPoint: Point = { id: '', x: currentX, y: currentY, label: '' };
  let currentAngleValue: number;
  if (movingAngle.point1Id === movingPointId) {
    currentAngleValue = calculateAngle(currentPoint, vertex, fixedPoint);
  } else {
    currentAngleValue = calculateAngle(fixedPoint, vertex, currentPoint);
  }

  // 固定点から頂点への方向ベクトル
  const fixedVec = vector(vertex, fixedPoint);
  const fixedAngle = Math.atan2(fixedVec.y, fixedVec.x);

  // 現在の距離を保持
  const currentDist = Math.sqrt((currentX - vertex.x) ** 2 + (currentY - vertex.y) ** 2);

  // 目標角度になるように回転 - 2つの候補を計算
  let angle1: number, angle2: number;
  if (movingAngle.point1Id === movingPointId) {
    // point1 なので、fixedPoint から targetAngle 分回転（2方向）
    angle1 = fixedAngle + targetAngleValue;
    angle2 = fixedAngle - targetAngleValue;
  } else {
    // point2 なので、fixedPoint から targetAngle 分回転（2方向）
    angle1 = fixedAngle - targetAngleValue;
    angle2 = fixedAngle + targetAngleValue;
  }

  // 候補1
  const snapX1 = vertex.x + Math.cos(angle1) * currentDist;
  const snapY1 = vertex.y + Math.sin(angle1) * currentDist;
  const dist1 = Math.sqrt((snapX1 - currentX) ** 2 + (snapY1 - currentY) ** 2);

  // 候補2
  const snapX2 = vertex.x + Math.cos(angle2) * currentDist;
  const snapY2 = vertex.y + Math.sin(angle2) * currentDist;
  const dist2 = Math.sqrt((snapX2 - currentX) ** 2 + (snapY2 - currentY) ** 2);

  // 現在位置に近い方を選択
  let snapX: number, snapY: number;
  if (dist1 < dist2) {
    snapX = snapX1;
    snapY = snapY1;
  } else {
    snapX = snapX2;
    snapY = snapY2;
  }

  // 角度の差を計算（ラジアン）
  const angleDiff = Math.abs(currentAngleValue - targetAngleValue);
  const angleDiffDeg = angleDiff * 180 / Math.PI;

  // スナップ位置までのピクセル距離
  const pixelDistance = Math.min(dist1, dist2);


  return {
    x: snapX,
    y: snapY,
    constraint,
    distance: pixelDistance, // ピクセル距離
    angleDiff: angleDiffDeg // 角度差（度）
  };
}

// 垂直制約を満たす位置を計算
// 垂直条件: 移動セグメント(fixedPoint → movingPoint) ⊥ 目標セグメント
// つまり: (movingPoint - fixedPoint) · targetDir = 0
// これは fixedPoint を通り、targetDir に垂直な直線上のすべての点を満たす
export function snapToPerpendicular(
  movingPointId: string,
  currentX: number,
  currentY: number,
  constraint: Constraint,
  points: Point[],
  segments: Segment[]
): SnapResult | null {
  const movingSeg = segments.find(
    s =>
      (s.pointId1 === movingPointId || s.pointId2 === movingPointId) &&
      constraint.elementIds.includes(s.id)
  );
  if (!movingSeg) return null;

  const targetSegId = constraint.elementIds.find(id => id !== movingSeg.id);
  const targetSeg = segments.find(s => s.id === targetSegId);
  if (!targetSeg) return null;

  // 固定点（移動セグメントの動かない方の端点）
  const fixedPointId = movingSeg.pointId1 === movingPointId ? movingSeg.pointId2 : movingSeg.pointId1;
  const fixedPoint = points.find(p => p.id === fixedPointId);
  if (!fixedPoint) return null;

  // 目標線分の方向ベクトル
  const tp1 = points.find(p => p.id === targetSeg.pointId1);
  const tp2 = points.find(p => p.id === targetSeg.pointId2);
  if (!tp1 || !tp2) return null;

  const targetDx = tp2.x - tp1.x;
  const targetDy = tp2.y - tp1.y;
  const targetLen = Math.sqrt(targetDx * targetDx + targetDy * targetDy);
  if (targetLen < 0.001) return null;

  // 垂直方向ベクトル（目標線分に垂直、正規化）
  const perpDirX = -targetDy / targetLen;
  const perpDirY = targetDx / targetLen;

  // 垂直制約を満たす直線: fixedPoint を通り、perpDir 方向
  // この直線上の任意の点 P は (P - fixedPoint) · targetDir = 0 を満たす
  // スナップ位置 = 現在位置をこの直線上に射影した点

  // 現在位置から fixedPoint への相対位置
  const relX = currentX - fixedPoint.x;
  const relY = currentY - fixedPoint.y;

  // 垂直方向への射影: t = (current - fixedPoint) · perpDir
  const t = relX * perpDirX + relY * perpDirY;

  // スナップ位置 = fixedPoint + t * perpDir
  const snapX = fixedPoint.x + t * perpDirX;
  const snapY = fixedPoint.y + t * perpDirY;

  // スナップ位置までのピクセル距離
  const snapDist = Math.sqrt((snapX - currentX) ** 2 + (snapY - currentY) ** 2);

  // 現在位置での角度差を計算（スナップを発動するかの判定用）
  const currentDx = currentX - fixedPoint.x;
  const currentDy = currentY - fixedPoint.y;
  const currentLen = Math.sqrt(currentDx * currentDx + currentDy * currentDy);
  if (currentLen < 0.001) return null;

  const dotProduct = (currentDx * targetDx + currentDy * targetDy) / (currentLen * targetLen);
  const angle = Math.acos(Math.max(-1, Math.min(1, Math.abs(dotProduct))));
  const angleDeg = angle * 180 / Math.PI;
  const angleDiffFrom90 = Math.abs(90 - angleDeg);

  return { x: snapX, y: snapY, constraint, distance: snapDist, angleDiff: angleDiffFrom90 };
}

// 平行制約を満たす位置を計算
// 平行条件: 移動セグメント(fixedPoint → movingPoint) ∥ 目標セグメント
// つまり: (movingPoint - fixedPoint) が targetDir と平行
// これは fixedPoint を通り、targetDir 方向の直線上のすべての点を満たす
export function snapToParallel(
  movingPointId: string,
  currentX: number,
  currentY: number,
  constraint: Constraint,
  points: Point[],
  segments: Segment[]
): SnapResult | null {
  const movingSeg = segments.find(
    s =>
      (s.pointId1 === movingPointId || s.pointId2 === movingPointId) &&
      constraint.elementIds.includes(s.id)
  );
  if (!movingSeg) return null;

  const targetSegId = constraint.elementIds.find(id => id !== movingSeg.id);
  const targetSeg = segments.find(s => s.id === targetSegId);
  if (!targetSeg) return null;

  // 固定点（移動セグメントの動かない方の端点）
  const fixedPointId = movingSeg.pointId1 === movingPointId ? movingSeg.pointId2 : movingSeg.pointId1;
  const fixedPoint = points.find(p => p.id === fixedPointId);
  if (!fixedPoint) return null;

  // 目標線分の方向ベクトル
  const tp1 = points.find(p => p.id === targetSeg.pointId1);
  const tp2 = points.find(p => p.id === targetSeg.pointId2);
  if (!tp1 || !tp2) return null;

  const targetDx = tp2.x - tp1.x;
  const targetDy = tp2.y - tp1.y;
  const targetLen = Math.sqrt(targetDx * targetDx + targetDy * targetDy);
  if (targetLen < 0.001) return null;

  // 平行方向ベクトル（目標線分と同じ方向、正規化）
  const parallelDirX = targetDx / targetLen;
  const parallelDirY = targetDy / targetLen;

  // 平行制約を満たす直線: fixedPoint を通り、parallelDir 方向
  // この直線上の任意の点 P は (P - fixedPoint) ∥ targetDir を満たす
  // スナップ位置 = 現在位置をこの直線上に射影した点

  // 現在位置から fixedPoint への相対位置
  const relX = currentX - fixedPoint.x;
  const relY = currentY - fixedPoint.y;

  // 平行方向への射影: t = (current - fixedPoint) · parallelDir
  const t = relX * parallelDirX + relY * parallelDirY;

  // スナップ位置 = fixedPoint + t * parallelDir
  const snapX = fixedPoint.x + t * parallelDirX;
  const snapY = fixedPoint.y + t * parallelDirY;

  // スナップ位置までのピクセル距離
  const snapDist = Math.sqrt((snapX - currentX) ** 2 + (snapY - currentY) ** 2);

  // 現在位置での角度差を計算（スナップを発動するかの判定用）
  const currentDx = currentX - fixedPoint.x;
  const currentDy = currentY - fixedPoint.y;
  const currentLen = Math.sqrt(currentDx * currentDx + currentDy * currentDy);
  if (currentLen < 0.001) return null;

  // 外積を使って平行度を計算（外積=0なら平行）
  const crossProduct = Math.abs(currentDx * targetDy - currentDy * targetDx) / (currentLen * targetLen);
  const angleDiffFromParallel = Math.asin(Math.min(1, crossProduct)) * 180 / Math.PI;

  return { x: snapX, y: snapY, constraint, distance: snapDist, angleDiff: angleDiffFromParallel };
}

// 全制約からスナップ位置を計算
export function calculateSnapPosition(
  movingPointId: string,
  currentX: number,
  currentY: number,
  constraints: Constraint[],
  points: Point[],
  segments: Segment[],
  angles: Angle[], // 等角制約のために追加
  snapThreshold: number = 50 // スナップする距離の閾値（ピクセル）- perpendicular/parallel用
): { x: number; y: number; snapped: boolean; snapConstraints: Constraint[] } {
  const snapResults: SnapResult[] = [];
  const eqLengthSnapThreshold = 12.5; // 等長制約のスナップ閾値（ピクセル）- 50pxの1/4
  const angleSnapThresholdDeg = 10; // 等角制約の角度差の閾値（度）
  const angleSnapThresholdPx = 12.5; // 等角制約のピクセル距離の閾値（ピクセル）- 50pxの1/4
  const perpendicularSnapThreshold = 15; // 垂直制約のスナップ閾値（ピクセル）- マグネット効果
  const parallelSnapThreshold = 15; // 平行制約のスナップ閾値（ピクセル）- マグネット効果

  for (const constraint of constraints) {
    let result: SnapResult | null = null;

    switch (constraint.type) {
      case 'eqLength':
        result = snapToEqLength(movingPointId, currentX, currentY, constraint, points, segments);
        // 等長制約はピクセル距離のみでチェック
        if (result && result.distance < eqLengthSnapThreshold) {
          snapResults.push(result);
        }
        break;
      case 'eqAngle':
        result = snapToEqAngle(movingPointId, currentX, currentY, constraint, points, angles);
        // 等角制約は角度差とピクセル距離の両方をチェック
        if (result && result.angleDiff !== undefined &&
            result.angleDiff < angleSnapThresholdDeg &&
            result.distance < angleSnapThresholdPx) {
          snapResults.push(result);
        }
        break;
      case 'perpendicular':
        result = snapToPerpendicular(movingPointId, currentX, currentY, constraint, points, segments);
        // 垂直制約はピクセル距離のみでチェック（マグネット効果）
        if (result && result.distance < perpendicularSnapThreshold) {
          snapResults.push(result);
        }
        break;
      case 'parallel':
        result = snapToParallel(movingPointId, currentX, currentY, constraint, points, segments);
        if (result && result.distance < parallelSnapThreshold) {
          snapResults.push(result);
        }
        break;
    }
  }

  if (snapResults.length === 0) {
    return { x: currentX, y: currentY, snapped: false, snapConstraints: [] };
  }

  // 複数の制約が閾値内にある場合、反復的にすべての制約を満たす位置を計算
  if (snapResults.length > 1) {
    let x = currentX;
    let y = currentY;
    const maxIterations = 20;
    const convergenceThreshold = 0.01; // px - 収束判定の閾値


    for (let iter = 0; iter < maxIterations; iter++) {
      let totalDx = 0;
      let totalDy = 0;
      let validResults = 0;

      // 各制約に対してスナップ位置を再計算し、移動方向を累積
      for (const snapResult of snapResults) {
        let result: SnapResult | null = null;
        const constraint = snapResult.constraint;

        switch (constraint.type) {
          case 'eqLength':
            result = snapToEqLength(movingPointId, x, y, constraint, points, segments);
            if (result && result.distance < eqLengthSnapThreshold) {
              totalDx += result.x - x;
              totalDy += result.y - y;
              validResults++;
            }
            break;
          case 'eqAngle':
            result = snapToEqAngle(movingPointId, x, y, constraint, points, angles);
            if (result && result.angleDiff !== undefined &&
                result.angleDiff < angleSnapThresholdDeg &&
                result.distance < angleSnapThresholdPx) {
              totalDx += result.x - x;
              totalDy += result.y - y;
              validResults++;
            }
            break;
          case 'perpendicular':
            result = snapToPerpendicular(movingPointId, x, y, constraint, points, segments);
            if (result && result.distance < perpendicularSnapThreshold) {
              totalDx += result.x - x;
              totalDy += result.y - y;
              validResults++;
            }
            break;
          case 'parallel':
            result = snapToParallel(movingPointId, x, y, constraint, points, segments);
            if (result && result.distance < parallelSnapThreshold) {
              totalDx += result.x - x;
              totalDy += result.y - y;
              validResults++;
            }
            break;
        }
      }

      // すべての制約が満たされない場合は収束失敗
      if (validResults < snapResults.length) {
        // 最も近い単一の制約にフォールバック
        snapResults.sort((a, b) => a.distance - b.distance);
        const best = snapResults[0];
        return {
          x: best.x,
          y: best.y,
          snapped: true,
          snapConstraints: [best.constraint]
        };
      }

      // 平均移動方向に一定割合移動（収束を安定させるため）
      const avgDx = totalDx / validResults;
      const avgDy = totalDy / validResults;
      const moveDistance = Math.sqrt(avgDx * avgDx + avgDy * avgDy);

      if (moveDistance < convergenceThreshold) {
        return {
          x,
          y,
          snapped: true,
          snapConstraints: snapResults.map(r => r.constraint)
        };
      }

      // 移動（減衰係数を適用して収束を安定化）
      const dampingFactor = 0.6;
      x += avgDx * dampingFactor;
      y += avgDy * dampingFactor;
    }

    return {
      x,
      y,
      snapped: true,
      snapConstraints: snapResults.map(r => r.constraint)
    };
  }

  // 単一の制約の場合は従来通り
  const best = snapResults[0];


  return {
    x: best.x,
    y: best.y,
    snapped: true,
    snapConstraints: [best.constraint]
  };
}
