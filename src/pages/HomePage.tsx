// ============================================================
// HOMEPAGE.TSX — Selección de negocio + frase motivacional
// ============================================================

import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../auth/AuthContext'
import { StatusBar } from '../components/layout/StatusBar'
import { BottomNav } from '../components/layout/BottomNav'
import { NEGOCIO_LIST, getNegocio } from '../config/businesses'
import { getLogo } from '../assets/logos'

/* ── Frases motivacionales personalizadas ── */
const FRASES = [
  { texto: 'Cada factura es un paso más hacia el éxito.', autor: 'Mozzafiato' },
  { texto: 'La excelencia no es un acto, es un hábito.', autor: 'Aristóteles' },
  { texto: 'Un buen servicio siempre deja huella.', autor: 'Mozzafiato' },
  { texto: 'Los grandes logros se construyen con pequeños detalles.', autor: 'John Wooden' },
  { texto: 'Hoy es un gran día para hacer las cosas bien.', autor: 'Mozzafiato' },
  { texto: 'El orden y la dedicación son la base de todo negocio exitoso.', autor: 'Mozzafiato' },
  { texto: 'La calidad nunca es un accidente, siempre es el resultado del esfuerzo.', autor: 'John Ruskin' },
  { texto: 'Tu actitud determina tu dirección.', autor: 'Mozzafiato' },
  { texto: 'Cada cliente satisfecho es la mejor publicidad.', autor: 'Bill Gates' },
  { texto: 'No cuentes los días, haz que los días cuenten.', autor: 'Muhammad Ali' },
  { texto: 'El trabajo en equipo hace que el sueño funcione.', autor: 'Mozzafiato' },
  { texto: 'La pasión por servir se nota en cada detalle.', autor: 'Mozzafiato' },
  { texto: 'Sé tan bueno que no puedan ignorarte.', autor: 'Steve Martin' },
  { texto: 'El éxito es la suma de pequeños esfuerzos repetidos día tras día.', autor: 'Robert Collier' },
]

function getFraseDelDia() {
  // Usar la fecha como semilla para que cambie cada día pero sea consistente durante el día
  const hoy = new Date()
  const seed = hoy.getFullYear() * 10000 + (hoy.getMonth() + 1) * 100 + hoy.getDate()
  const idx = seed % FRASES.length
  return FRASES[idx]
}

interface HomePageProps {
  onNavigate: (step: string) => void
}

export function HomePage({ onNavigate }: HomePageProps) {
  const { user } = useAuth()
  const [pendingNegocio, setPendingNegocio] = useState<string | null>(null)
  const nombre = user?.nombre?.split(' ')[0] ?? 'Usuario'

  const frase = useMemo(() => getFraseDelDia(), [])

  return (
    <div className="h-full bg-bg flex flex-col">
      <StatusBar />

      <div className="flex-1 px-4 pt-5 pb-24 max-w-lg mx-auto w-full overflow-y-auto flex flex-col">
        {/* Bienvenida */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <h1 className="text-xl font-bold text-white">
            Hola, {nombre}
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

        {/* ── Frase motivacional ── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="flex-1 flex flex-col justify-center items-center text-center px-4 mb-6"
        >
          <p className="text-sm text-white/60 italic leading-relaxed">
            &ldquo;{frase.texto}&rdquo;
          </p>
          <p className="text-xs text-white/30 mt-2">— {frase.autor}</p>
        </motion.div>

        {/* ── Botón admin compacto ── */}
        {(user?.rol === 'admin' || user?.rol === 'contable') && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="flex justify-center mb-2"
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
