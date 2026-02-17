// ./pazzle/src/PuzzleApp.tsx
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CanvasPanel from './components/CanvasPanel';
import KnowledgeList from './components/KnowledgeList';
import GoalPanel from './components/GoalPanel';
import InferencePopup from './components/InferencePopup';
import Toolbar from './components/Toolbar';
import type { Proposition, InferenceCandidate } from './types';
import { seedGoal, seedPropositions, seedRules } from './seed';
import { getEngine } from './engineBridge';
import { toJa } from './i18n/jaProposition';

function addCanvasNode(p: Proposition, x = 80, y = 80) {
  const api: any = (window as any).canvasAPI;
  if (!api?.addNode) return;
  const disp = toJa(p);
  api.addNode({ id: p.id, kind: p.kind, title: disp.title, body: disp.body ?? p.body, x, y, premises: p.premises ?? [] });}

export default function PuzzleApp() {
  const [goal] = useState<Proposition>(seedGoal);
  const [items, setItems] = useState<Proposition[]>(seedPropositions);
  const [selectedIds, setSelected] = useState<Set<string>>(new Set());
  const [cands, setCands] = useState<InferenceCandidate[] | null>(null);
  const engineRef = useRef<ReturnType<typeof getEngine> | null>(null);

  useEffect(() => {
    items.forEach((p, i) => addCanvasNode(p, 80 + (i%3)*280, 120 + Math.floor(i/3)*160));
    addCanvasNode(goal, 520, 16);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') handleInfer();
      if (e.key === 'Escape') setCands(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const toggle = useCallback((id: string) => {
    setSelected(prev => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }, []);

  const selectedFacts = useMemo(() => items.filter(i => selectedIds.has(i.id)), [items, selectedIds]);

  async function ensureEngine() {
    if (!engineRef.current) engineRef.current = getEngine();
    return engineRef.current;
  }

  const handleInfer = useCallback(async () => {
    const eng = await ensureEngine();
    const engine = await eng!;
    const facts = selectedFacts;
    const c = await engine.infer(facts, seedRules, { mode: 'once', requireUseAllInputFacts: false });
    setCands(c);
  }, [selectedFacts]);

  const adopt = useCallback((cand: InferenceCandidate) => {
    const newProp: Proposition = {
      id: cand.id,
      kind: cand.kind,
      title: cand.title,
      body: cand.body,
      premises: cand.premises,
      atom: cand.atom,
    };
    setItems(prev => [...prev, newProp]);
    addCanvasNode(newProp, 520, 320 + Math.random()*120);
    setCands(null);
    setSelected(new Set());
  }, []);

  const declare = useCallback(() => {
    const proved = items.some(i => 
      (i.title === goal.title) ||
      (i.atom && goal.atom && i.atom.kind===goal.atom.kind && i.atom.args.join(',')===goal.atom.args.join(',')) ||
      i.id === goal.id
    );
    alert(proved ? '🎉 証明が完了しました！' : 'まだゴールに到達していません');
  }, [items, goal]);

  const align = useCallback(() => {
    const api: any = (window as any).canvasAPI;
    if (api?.layout) api.layout('grid');
  }, []);
  const zoomIn = useCallback(() => {
    const api: any = (window as any).canvasAPI;
    if (api?.zoomAtStagePoint) api.zoomAtStagePoint(600, 360, 1.15);
  }, []);
  const zoomOut = useCallback(() => {
    const api: any = (window as any).canvasAPI;
    if (api?.zoomAtStagePoint) api.zoomAtStagePoint(600, 360, 1/1.15);
  }, []);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gridTemplateRows: '64px 1fr', height: '100vh' }}>
      <div style={{ gridColumn: '1 / 2', gridRow: '1 / 2', borderBottom: '1px solid #eee', background: '#fff' }} />
      <div style={{ gridColumn: '2 / 3', gridRow: '1 / 2' }}>
        <GoalPanel goal={goal} onDeclare={declare} />
      </div>
      <div style={{ gridColumn: '1 / 2', gridRow: '2 / 3', borderRight: '1px solid #eee' }}>
        <KnowledgeList items={items} selectedIds={selectedIds} onToggle={toggle} />
      </div>
      <div style={{ gridColumn: '2 / 3', gridRow: '2 / 3', position: 'relative' }}>
        <CanvasPanel />
        <Toolbar onInfer={handleInfer} onAlign={align} onZoomIn={zoomIn} onZoomOut={zoomOut} />
        <InferencePopup open={!!cands} candidates={cands ?? []} onAdopt={adopt} onClose={() => setCands(null)} />
      </div>
    </div>
  );
}
