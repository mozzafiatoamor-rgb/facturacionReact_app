// ============================================================
// HOMEPAGE.TSX — Selección de negocio + resumen + acceso admin
// ============================================================

import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../auth/AuthContext'
import { useSolicitudes } from '../hooks/useSheets'
import { StatusBar } from '../components/layout/StatusBar'
import { BottomNav } from '../components/layout/BottomNav'
import { StatBox } from '../components/shared/StatBox'
import { isToday } from '../utils/dates'
import { NEGOCIO_LIST, getNegocio } from '../config/businesses'
import { getLogo } from '../assets/logos'

interface HomePageProps {
  onNavigate: (step: string) => void
}

export function HomePage({ onNavigate }: HomePageProps) {
  const { user } = useAuth()
  const { data: solicitudes = [], isLoading } = useSolicitudes()
  const [pendingNegocio, setPendingNegocio] = useState<string | null>(null)

  /* ── Stats reales ── */
  const totalHoy   = useMemo(() => solicitudes.filter((s) => isToday(s.fecha)).length, [solicitudes])
  const pendientes = solicitudes.filter((s) => s.status === 'Pendiente').length

  return (
    <div className="h-full bg-bg flex flex-col">
      <StatusBar />

      <div className="flex-1 px-4 pt-5 pb-24 max-w-lg mx-auto w-full overflow-y-auto">
        {/* Bienvenida */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <h1 className="text-xl font-bold text-white">
            Hola, {user?.nombre?.split(' ')[0] ?? 'Usuario'}
          </h1>
          <p className="text-sm text-muted mt-0.5">Selecciona un negocio para facturar</p>
        </motion.div>

        {/* ── Botones de negocio con efecto neón ── */}
        <div className="flex flex-col gap-5 mb-8">
          {NEGOCIO_LIST.map((n, i) => (
            <motion.button
              key={n.id}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.12, type: 'spring', damping: 18 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setPendingNegocio(n.id)}
              className="relative rounded-2xl p-5 flex items-center gap-4 overflow-hidden"
              style={{
                background: n.theme.headerBg,
                boxShadow: `0 0 18px ${n.theme.accent}40, 0 0 60px ${n.theme.accent}18, inset 0 1px 0 ${n.theme.accent}25`,
                border: `1.5px solid ${n.theme.accent}50`,
              }}
            >
              {/* Neon glow overlay */}
              <div
                className="absolute inset-0 rounded-2xl pointer-events-none"
                style={{
                  background: `radial-gradient(ellipse at 30% 50%, ${n.theme.accent}12 0%, transparent 70%)`,
                }}
              />
              {/* Animated border glow */}
              <div
                className="absolute inset-0 rounded-2xl pointer-events-none neon-pulse"
                style={{
                  boxShadow: `0 0 24px ${n.theme.accent}30, 0 0 48px ${n.theme.accent}10`,
                }}
              />

              <img
                src={getLogo(n.logoKey)}
                alt={n.name}
                className="relative z-10 h-16 w-16 object-contain rounded-xl"
                style={{ filter: `drop-shadow(0 0 8px ${n.theme.accent}60)` }}
              />
              <div className="relative z-10 text-left flex-1">
                <p className="text-lg font-bold" style={{ color: n.theme.headerText }}>
                  {n.name}
                </p>
                <p className="text-xs mt-0.5" style={{ color: `${n.theme.accent}CC` }}>
                  Generar factura
                </p>
              </div>
              <span
                className="relative z-10 text-2xl font-light"
                style={{ color: n.theme.accent }}
              >
                →
              </span>
            </motion.button>
          ))}
        </div>

        {/* ── Stats del día (solo conteo, sin montos) ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
        >
          <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-3">
            Resumen
          </p>
          <div className="grid grid-cols-2 gap-2.5 mb-6">
            <StatBox label="Hoy"        value={totalHoy}   icon="🧾" />
            <StatBox label="Pendientes" value={pendientes} icon="⏳" highlight={pendientes > 0} />
          </div>
        </motion.div>

        {/* ── Solicitudes recientes ── */}
        {!isLoading && solicitudes.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.35 }}
            className="mb-6"
          >
            <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-3">
              Últimas solicitudes
            </p>
            {solicitudes.slice(0, 3).map((s) => (
              <div
                key={s.id}
                className="bg-surface border border-white/10 rounded-xl p-3.5 mb-2 flex items-center justify-between"
              >
                <div>
                  <p className="text-sm font-semibold text-white">
                    {s.negocio === 'casaregina' ? 'Casa Regina' : 'Mozzafiato'} · {s.fecha}
                  </p>
                  <p className="text-xs text-muted mt-0.5">
                    {s.rfc} · {s.hora}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                    s.status === 'Pendiente'
                      ? 'bg-warning/15 text-warning'
                      : s.status === 'Procesada'
                      ? 'bg-success/15 text-success'
                      : s.status === 'Cancelada'
                      ? 'bg-danger/15 text-danger'
                      : 'bg-muted/15 text-muted'
                  } ${s._optimistic ? 'opacity-60' : ''}`}
                >
                  {s._optimistic ? '⏳' : s.status}
                </span>
              </div>
            ))}
          </motion.div>
        )}

        {isLoading && <SkeletonList />}

        {/* ── Botón admin compacto ── */}
        {(user?.rol === 'admin' || user?.rol === 'contable') && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="flex justify-center"
          >
            <button
              onClick={() => onNavigate('admin')}
              className="flex flex-col items-center gap-1.5 px-6 py-3 rounded-xl bg-surface border border-white/10 hover:border-white/20 transition-colors"
            >
              <span className="text-2xl">⚙️</span>
              <span className="text-[10px] font-medium text-muted uppercase tracking-wide">Admin</span>
            </button>
          </motion.div>
        )}
      </div>

      <BottomNav onNavigate={onNavigate} />

      {/* ── Popup de confirmación de negocio ── */}
      <AnimatePresence>
        {pendingNegocio && (() => {
          const pn = getNegocio(pendingNegocio)
          const pLogo = getLogo(pn.logoKey)
          return (
            <motion.div
              key="confirm-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center px-6"
              onClick={() => setPendingNegocio(null)}
            >
              <motion.div
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.85, opacity: 0 }}
                transition={{ type: 'spring', damping: 20 }}
                className="w-full max-w-xs rounded-2xl overflow-hidden border-2"
                style={{ background: pn.theme.headerBg, borderColor: `${pn.theme.accent}50` }}
                onClick={e => e.stopPropagation()}
              >
                <div className="p-6 text-center">
                  <img src={pLogo} alt={pn.name} className="h-16 w-auto object-contain mx-auto mb-4" />
                  <p className="text-lg font-bold mb-1" style={{ color: pn.theme.headerText }}>
                    ¿Generar factura para {pn.name}?
                  </p>
                  <p className="text-xs mb-6" style={{ color: `${pn.theme.headerText}80` }}>
                    Confirma que seleccionaste el negocio correcto
                  </p>
                  <div className="flex flex-col gap-3">
                    <button
                      onClick={() => { onNavigate(`mesero:${pendingNegocio}`); setPendingNegocio(null) }}
                      className="btn w-full text-sm font-bold py-3 rounded-xl"
                      style={{ background: pn.theme.accent, color: pn.theme.headerBg }}
                    >
                      Sí, es {pn.name}
                    </button>
                    <button
                      onClick={() => setPendingNegocio(null)}
                      className="btn w-full text-sm font-medium py-3 rounded-xl bg-white/10 text-white"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )
        })()}
      </AnimatePresence>

      {/* Neon pulse animation */}
      <style>{`
        @keyframes neonPulse {
          0%, 100% { opacity: 0.6; }
          50% { opacity: 1; }
        }
        .neon-pulse {
          animation: neonPulse 2.5s ease-in-out infinite;
        }
      `}</style>
    </div>
  )
}

function SkeletonList() {
  return (
    <div className="space-y-2.5 mb-6">
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-surface border border-white/10 rounded-xl p-3.5 animate-pulse">
          <div className="h-3.5 bg-surface2 rounded w-2/3 mb-2" />
          <div className="h-3 bg-surface2 rounded w-1/3" />
        </div>
      ))}
    </div>
  )
}
