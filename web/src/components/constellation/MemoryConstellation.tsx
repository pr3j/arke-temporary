import { Line, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { AnimatePresence, motion } from 'framer-motion';
import React, { useMemo, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import * as THREE from 'three';
import { useMobile } from '../../hooks/useMobile';
import type { Memory } from '../../types';
import { useMoods } from '../../hooks/useMoods';
import { sanitizeHtml } from '../../utils/sanitize';

interface Props {
  memories: Memory[];
  onMemorySelect: (m: Memory) => void;
  onAddMemory: () => void;
}

// ─────────────────────────────────────────────────────────────────────────
// 3D Memory Orb
// ─────────────────────────────────────────────────────────────────────────
function MemoryOrb({ memory, onClick }: { memory: Memory; onClick: () => void }) {
  const ref = useRef<THREE.Mesh>(null);
  const { allMoods } = useMoods();
  const color = allMoods.find(m => m.value === memory.mood)?.color || '#6bc577';

  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.position.y +=
        Math.sin(clock.getElapsedTime() * 0.5 + memory.id.charCodeAt(0)) * 0.0008;
    }
  });

  return (
    <mesh ref={ref} onClick={(e) => { e.stopPropagation(); onClick(); }}>
      <sphereGeometry args={[0.22, 32, 32]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={0.8}
        roughness={0.2}
        metalness={0.3}
      />
    </mesh>
  );
}

// Helper: create a gentle curve between two points for mood connections
function createCurvePoints(p1: THREE.Vector3, p2: THREE.Vector3): THREE.Vector3[] {
  const mid = p1.clone().add(p2).multiplyScalar(0.5);
  mid.y += 0.8;
  const dir = new THREE.Vector3().subVectors(p2, p1).normalize();
  const perp = new THREE.Vector3(-dir.z, 0, dir.x);
  mid.x += perp.x * 0.5;
  mid.z += perp.z * 0.5;
  return [p1, mid, p2];
}

// ─────────────────────────────────────────────────────────────────────────
// 3D Constellation Scene
// ─────────────────────────────────────────────────────────────────────────
function ConstellationScene({
  memories,
  positions,
  onSelect,
}: {
  memories: Memory[];
  positions: THREE.Vector3[];
  onSelect: (m: Memory) => void;
}) {
  const { allMoods } = useMoods();
  // Base white lines between consecutive memories (by index)
  const baseLinePoints = useMemo(() => {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < positions.length - 1; i++) {
      points.push(positions[i], positions[i + 1]);
    }
    return points;
  }, [positions]);

  // Same‑mood curved connections
  const moodConnections = useMemo(() => {
    const groups: Record<string, Memory[]> = {};
    memories.forEach((m) => {
      if (!groups[m.mood]) groups[m.mood] = [];
      groups[m.mood].push(m);
    });

    const connections: { points: THREE.Vector3[]; color: string }[] = [];
    for (const [mood, group] of Object.entries(groups)) {
      if (group.length < 2) continue;
      const color = allMoods.find(m => m.value === mood)?.color || '#ffffff';
      for (let i = 0; i < group.length - 1; i++) {
        const idxA = memories.findIndex((m) => m.id === group[i].id);
        const idxB = memories.findIndex((m) => m.id === group[i + 1].id);
        if (idxA !== -1 && idxB !== -1) {
          const p1 = positions[idxA];
          const p2 = positions[idxB];
          if (p1 && p2) {
            connections.push({ points: createCurvePoints(p1, p2), color });
          }
        }
      }
    }
    return connections;
  }, [memories, positions, allMoods]);

  return (
    <>
      <ambientLight intensity={0.4} />
      <pointLight position={[10, 10, 10]} intensity={1} />
      <pointLight position={[-10, -10, -5]} intensity={0.5} color="#334466" />

      {/* Base thin white lines (all memories) */}
      {baseLinePoints.length > 0 && (
        <lineSegments>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[new Float32Array(baseLinePoints.flatMap(v => [v.x, v.y, v.z])), 3]}
            />
          </bufferGeometry>
          <lineBasicMaterial color="#ffffff" transparent opacity={0.15} linewidth={1} />
        </lineSegments>
      )}

      {/* Same‑mood curved lines */}
      {moodConnections.map((conn, idx) => (
        <Line
          key={`mood-${idx}`}
          points={conn.points}
          color={conn.color}
          lineWidth={2}
          transparent
          opacity={0.6}
          blending={THREE.AdditiveBlending}
        />
      ))}

      {/* Memory orbs */}
      {memories.map((m, i) => (
        <group key={m.id} position={positions[i]}>
          <MemoryOrb memory={m} onClick={() => onSelect(m)} />
        </group>
      ))}

      <OrbitControls
        enablePan={false}
        minDistance={3}
        maxDistance={30}
        autoRotate
        autoRotateSpeed={0.3}
        enableDamping
        dampingFactor={0.05}
      />
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Mobile Card View (no 3D)
// ─────────────────────────────────────────────────────────────────────────
function MobileView({ memories, onSelect, onAddMemory }: { memories: Memory[]; onSelect: (m: Memory) => void; onAddMemory: () => void }) {
  const { t } = useTranslation();
  const { allMoods } = useMoods();
  const [search, setSearch] = useState('');
  const [filterMood, setFilterMood] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    return memories.filter(m => {
      if (filterMood && m.mood !== filterMood) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const text = m.story.replace(/<[^>]*>/g, '').toLowerCase();
        if (!text.includes(q) && !(m.location?.name || '').toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [memories, search, filterMood]);

  const hasFilter = !!search.trim() || !!filterMood;

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 pt-3 pb-2 flex flex-col gap-2 border-b border-white/5">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/25 text-xs">🔍</span>
            <input
              ref={searchRef}
              type="search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={t('common.search')}
              className="w-full pl-8 pr-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white/70 text-sm font-mono focus:outline-none focus:border-white/25 transition placeholder:text-white/20"
            />
          </div>
          <button
            onClick={() => setShowFilters(v => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-mono transition border ${showFilters || filterMood ? 'bg-white/15 border-white/25 text-white/70' : 'bg-white/5 border-white/10 text-white/35 hover:bg-white/10'}`}
          >
            {t('constellation.filter')}{filterMood ? ` ${t('constellation.filterActive')}` : ''}
          </button>
          <button
            onClick={onAddMemory}
            className="px-3 py-2 bg-white/10 hover:bg-white/15 active:bg-white/20 rounded-xl text-white/60 text-xs font-mono transition border border-white/10"
          >+</button>
        </div>

        <AnimatePresence>
          {showFilters && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="flex gap-1.5 flex-wrap pb-1">
                <button onClick={() => setFilterMood(null)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-mono transition border ${!filterMood ? 'bg-white/20 border-white/30 text-white' : 'bg-white/5 border-white/10 text-white/35 hover:bg-white/10'}`}
                >{t('constellation.all')}</button>
                {allMoods.map(m => (
                  <button key={m.value} onClick={() => setFilterMood(filterMood === m.value ? null : m.value)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono transition border ${filterMood === m.value ? 'bg-white/20 border-white/30 text-white' : 'bg-white/5 border-white/8 text-white/35 hover:bg-white/10'}`}
                    style={filterMood === m.value ? { borderColor: m.color + '60' } : {}}
                  >
                    {m.isCustom ? (
                      <><span>{m.emoji}</span><span className="text-white/50">{m.label}</span></>
                    ) : (
                      <><span className="w-1.5 h-1.5 rounded-full" style={{ background: m.color }} />{t('memory.mood.' + m.value)}</>
                    )}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {hasFilter && (
        <div className="px-4 py-2 flex items-center justify-between">
          <span className="text-white/25 text-[10px] font-mono">
            {filtered.length} {t('common.memory', { count: filtered.length })}
          </span>
          <button onClick={() => { setSearch(''); setFilterMood(null); }}
            className="text-white/20 text-[10px] font-mono hover:text-white/40 transition">
            {t('common.clear')} ✕
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-2 pb-24">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            {memories.length === 0 ? (
              <>
                <p className="text-white/25 text-sm font-mono">{t('timeline.noMemories')}</p>
                <p className="text-white/15 text-xs font-mono">{t('common.tapToAddFirst')}</p>
                <button onClick={onAddMemory}
                  className="mt-2 px-5 py-2.5 bg-white/8 hover:bg-white/12 rounded-full text-white/50 text-xs font-mono transition border border-white/10">
                  + {t('common.addMemory')}
                </button>
              </>
            ) : (
              <>
                <p className="text-white/25 text-sm font-mono">{t('common.noMatches')}</p>
                <p className="text-white/15 text-xs font-mono">{t('constellation.tryDifferentWords')}</p>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filtered.map(memory => (
              <MemoryCard key={memory.id} memory={memory} onSelect={onSelect} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const MemoryCard = React.memo(function MemoryCard({ memory, onSelect }: { memory: Memory; onSelect: (m: Memory) => void }) {
  const { t } = useTranslation();
  const { allMoods } = useMoods();
  const moodInfo = allMoods.find(m => m.value === memory.mood);
  return (
    <motion.div
      onClick={() => onSelect(memory)}
      whileTap={{ scale: 0.985 }}
      className="flex gap-3 p-3 bg-white/4 hover:bg-white/7 active:bg-white/10 rounded-2xl border border-white/8 cursor-pointer transition-colors"
    >
      <img
        src={memory.thumbnailUrl || memory.photoUrl}
        alt=""
        className="w-20 h-20 rounded-xl object-cover flex-shrink-0 bg-white/5"
        onError={e => (e.currentTarget.style.opacity = '0')}
      />
      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          <div className="text-white/65 text-sm font-mono line-clamp-2 leading-snug"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(memory.story) }} />
        </div>
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          <div className="flex items-center gap-1">
            <div className="w-1.5 h-1.5 rounded-full" style={{ background: moodInfo?.color, boxShadow: `0 0 4px ${moodInfo?.color}` }} />
            <span className="text-white/25 text-[10px] font-mono">
  {moodInfo?.isCustom ? `${moodInfo.emoji} ${moodInfo.label}` : t('memory.mood.' + memory.mood)}
</span>
          </div>
          <span className="text-white/15 text-[9px]">·</span>
          <span className="text-white/20 text-[10px] font-mono">
            {new Date(memory.dateAdded).toLocaleDateString('en', { month: 'short', year: 'numeric' })}
          </span>
          {memory.replies.length > 0 && (
            <>
              <span className="text-white/15 text-[9px]">·</span>
              <span className="text-white/20 text-[10px] font-mono">💬 {memory.replies.length}</span>
            </>
          )}
          {memory.location?.name && (
            <span className="text-white/15 text-[10px] font-mono truncate max-w-[80px]">📍 {memory.location.name}</span>
          )}
        </div>
      </div>
    </motion.div>
  );
});

// ─────────────────────────────────────────────────────────────────────────
// Desktop 3D View
// ─────────────────────────────────────────────────────────────────────────
function DesktopView({ memories, onSelect, onAddMemory }: { memories: Memory[]; onSelect: (m: Memory) => void; onAddMemory: () => void }) {
  const [search, setSearch] = useState('');
  const [filterMood, setFilterMood] = useState<string | null>(null);
  const [showSearch, setShowSearch] = useState(false);
  const { t } = useTranslation();
  const { allMoods } = useMoods();

  const filtered = useMemo(() => {
    return memories.filter(m => {
      if (filterMood && m.mood !== filterMood) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const text = m.story.replace(/<[^>]*>/g, '').toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [memories, search, filterMood]);

  const positions = useMemo(() => {
    return filtered.map((_, i) => {
      const phi = Math.acos(-1 + (2 * i) / Math.max(filtered.length, 1));
      const theta = Math.sqrt(filtered.length * Math.PI) * phi;
      const r = 5 + (i % 3);
      return new THREE.Vector3(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta),
        r * Math.cos(phi)
      );
    });
  }, [filtered]);

  React.useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') setShowSearch(v => !v);
      if (e.key === 'Escape') setShowSearch(false);
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, []);

  return (
    <div className="relative w-full h-full">
      <Canvas camera={{ position: [0, 0, 12], fov: 60 }} className="w-full h-full">
        <color attach="background" args={['#000000']} />
        {filtered.length > 0 ? (
          <ConstellationScene memories={filtered} positions={positions} onSelect={onSelect} />
        ) : (
          <OrbitControls autoRotate autoRotateSpeed={0.3} />
        )}
      </Canvas>

      <div className="absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-3">
        <button
          onClick={() => setShowSearch(v => !v)}
          className="flex items-center gap-2 px-4 py-2 bg-black/60 hover:bg-black/80 border border-white/10 rounded-full font-mono text-xs text-white/40 hover:text-white/60 transition backdrop-blur"
        >
          <span>🔍</span>
          <span>{showSearch ? t('common.searchClose') : t('common.searchOpen')}</span>
          {(filterMood || search) && <span className="text-white/60">●</span>}
        </button>
        <button
          onClick={onAddMemory}
          className="px-4 py-2 bg-white/8 hover:bg-white/15 border border-white/10 rounded-full font-mono text-xs text-white/50 hover:text-white/70 transition backdrop-blur"
        >
          + {t('common.addMemory')}
        </button>
      </div>

      <AnimatePresence>
        {showSearch && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-16 left-1/2 -translate-x-1/2 bg-black/90 border border-white/10 rounded-2xl p-4 backdrop-blur-xl w-[90%] max-w-md"
          >
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={t('common.search')}
              autoFocus
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white/70 text-sm font-mono focus:outline-none focus:border-white/25 transition placeholder:text-white/20 mb-3"
            />
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setFilterMood(null)}
                className={`px-3 py-1 rounded-full text-[10px] font-mono transition border ${!filterMood ? 'bg-white/20 border-white/30 text-white' : 'bg-white/5 border-white/8 text-white/35 hover:bg-white/10'}`}
              >
                {t('constellation.all')}
              </button>
              {allMoods.map(m => (
                <button
                  key={m.value}
                  onClick={() => setFilterMood(filterMood === m.value ? null : m.value)}
                  className={`flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-mono transition border ${filterMood === m.value ? 'bg-white/20 border-white/30 text-white' : 'bg-white/5 border-white/8 text-white/35 hover:bg-white/10'}`}
                  style={filterMood === m.value ? { borderColor: m.color + '60' } : {}}
                >
                  {m.isCustom ? (
                    <><span>{m.emoji}</span><span className="text-white/50">{m.label}</span></>
                  ) : (
                    <><span className="w-1.5 h-1.5 rounded-full" style={{ background: m.color }} />{t('memory.mood.' + m.value)}</>
                  )}
                </button>
              ))}
            </div>
            {(search || filterMood) && (
              <p className="text-white/25 text-[10px] font-mono mt-2">
                {filtered.length} {t('common.memory', { count: filtered.length })} {t('common.found')}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {memories.length === 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <p className="text-white/20 font-mono text-sm">{t('timeline.noMemories')}</p>
          <p className="text-white/10 font-mono text-xs mt-1"><Trans i18nKey="common.clickToBegin" values={{ button: t('common.addMemory') }} /></p>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Main Export
// ─────────────────────────────────────────────────────────────────────────
export function MemoryConstellation({ memories, onMemorySelect, onAddMemory }: Props) {
  const isMobile = useMobile();

  if (isMobile) {
    return <MobileView memories={memories} onSelect={onMemorySelect} onAddMemory={onAddMemory} />;
  }

  return <DesktopView memories={memories} onSelect={onMemorySelect} onAddMemory={onAddMemory} />;
}