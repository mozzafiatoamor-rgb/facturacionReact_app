// ============================================================
// MESEROPAGA.TSX — Paso 1: Negocio + Mesa, monto, tipo de pago, notas
// Step indicator animado · inputs numéricos con inputMode
// Botón "Enviar link para llevar" → genera link WhatsApp
// ============================================================

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { StatusBar } from '../components/layout/StatusBar'
import { useToast } from '../hooks/useToast'
import { useUsuarios } from '../hooks/useSheets'
import { TIPOS_PAGO } from '../api/config'
import { buildLlevarUrl, buildLlevarUrlFromCode, buildWhatsAppUrl, buildWhatsAppMessage } from '../utils/llevar'
import { validateRecibo, findLinkByRecibo } from '../api/appscript'
import { now } from '../utils/dates'
import { NEGOCIO_LIST, getNegocio } from '../config/businesses'
import { getLogo } from '../assets/logos'
import type { CurrentOrder } from '../api/types'

const STEPS = ['Negocio', 'Datos', 'Enviar']

interface MeseroPageProps {
  initial?:    Partial<CurrentOrder>
  onGenerarFactura: (order: CurrentOrder) => void
  onBack:      () => void
  userName:    string
}

export function MeseroPage({ initial, onGenerarFactura, onBack, userName }: MeseroPageProps) {
  const { toast } = useToast()
  const [negocio,  setNegocio ] = useState(initial?.negocio  ?? '')
  const [pendingNegocio, setPendingNegocio] = useState<string | null>(null)
  const mesa = '' // Campo eliminado — se mantiene para compatibilidad con el modelo
  const [monto,    setMonto   ] = useState(initial?.monto    ?? '')
  const [tipoPago, setTipoPago] = useState(initial?.tipoPago ?? '')
  const [notas,    setNotas   ] = useState(initial?.notas    ?? '')
  const [recibo,   setRecibo  ] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [sendingLink, setSendingLink] = useState(false)
  const [copyingLink, setCopyingLink] = useState(false)
  const [copied, setCopied] = useState(false)
  const [validatingRecibo, setValidatingRecibo] = useState(false)
  const [reciboValidated, setReciboValidated] = useState<boolean | null>(null) // null=no validado, true=ok, false=error
  const [reciboError, setReciboError] = useState('')
  // Manager override
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [authPin, setAuthPin] = useState('')
  const [authMotivo, setAuthMotivo] = useState('')
  const [managerOverride, setManagerOverride] = useState(false)
  const [overrideManager, setOverrideManager] = useState('')
  // Link existente
  const [existingLinkCode, setExistingLinkCode] = useState<string | null>(null)
  const [existingLinkUrl, setExistingLinkUrl] = useState('')
  const { data: usuarios } = useUsuarios()

  // Determinar si los botones deben bloquearse:
  // - recibo vacío sin autorización → bloqueado
  // - recibo con error de validación sin autorización → bloqueado
  const reciboMissing = negocio === 'mozzafiato' && !recibo.trim() && !managerOverride
  const reciboFailed  = negocio === 'mozzafiato' && reciboValidated === false && !managerOverride
  const reciboBlocked = reciboMissing || reciboFailed

  function handleAuthSubmit() {
    if (!authPin.trim()) { toast('Ingresa el PIN del gerente', 'error'); return }
    if (!authMotivo.trim()) { toast('Ingresa el motivo de la autorización', 'error'); return }
    const manager = (usuarios ?? []).find(
      u => u.pin === authPin.trim() && (u.rol === 'admin' || u.rol === 'contable') && u.activo
    )
    if (!manager) {
      toast('PIN inválido o sin permisos de gerente', 'error')
      return
    }
    setManagerOverride(true)
    setOverrideManager(manager.nombre)
    setShowAuthModal(false)
    setAuthPin('')
    setAuthMotivo('')
    toast(`Autorizado por ${manager.nombre}`, 'success')
  }

  async function handleValidateRecibo() {
    if (negocio !== 'mozzafiato' || !recibo.trim()) return
    setValidatingRecibo(true)
    setReciboValidated(null)
    setReciboError('')
    setExistingLinkCode(null)
    setExistingLinkUrl('')
    try {
      // 1. Buscar si ya existe un link para este recibo
      const linkResult = await findLinkByRecibo(recibo.trim())
      if (linkResult.found && linkResult.code) {
        const url = buildLlevarUrlFromCode(linkResult.code)
        setExistingLinkCode(linkResult.code)
        setExistingLinkUrl(url)
        setMonto(linkResult.monto || '')
        setReciboValidated(true)
        setReciboError('')
        toast('Este recibo ya tiene un link generado. Puedes reenviarlo.', 'info')
        return
      }

      // 2. Validar con Loyverse
      const result = await validateRecibo(recibo.trim())
      if (!result.found) {
        setReciboValidated(false)
        setReciboError('Recibo no encontrado en Loyverse')
        return
      }
      // Auto-llenar el monto con el total de Loyverse
      const loyverseTotal = result.total.toFixed(2)
      if (!monto || parseFloat(monto) === 0) {
        setMonto(loyverseTotal)
        setReciboValidated(true)
        setReciboError('')
        toast(`Monto $${loyverseTotal} cargado de Loyverse`, 'success')
      } else {
        const montoNum = parseFloat(monto)
        if (Math.abs(result.total - montoNum) > 0.50) {
          setReciboValidated(false)
          setReciboError(`Monto no coincide: Loyverse $${loyverseTotal} vs capturado $${montoNum.toFixed(2)}`)
          return
        }
        setReciboValidated(true)
        setReciboError('')
      }
    } catch {
      setReciboValidated(false)
      setReciboError('Error al consultar Loyverse')
    } finally {
      setValidatingRecibo(false)
    }
  }

  function validate(): boolean {
    if (!negocio) { toast('Selecciona el negocio', 'error'); return false }
    if (!monto || parseFloat(monto) <= 0) { toast('Monto inválido', 'error'); return false }
    if (!tipoPago) { toast('Selecciona el tipo de pago', 'error'); return false }
    if (negocio === 'mozzafiato' && !recibo.trim() && !managerOverride) {
      toast('Se requiere número de recibo o autorización del gerente.', 'error')
      return false
    }
    if (negocio === 'mozzafiato' && reciboValidated === false && !managerOverride) {
      toast('El recibo no pasó la validación. Solicita autorización del gerente.', 'error')
      return false
    }
    return true
  }

  async function handleEnviarWhatsApp() {
    if (!validate()) return
    const num = whatsapp.replace(/\D/g, '')
    if (num.length < 10) {
      toast('Ingresa un número válido de 10 dígitos', 'error')
      return
    }
    setSendingLink(true)
    try {
      const { date, time } = now()
      const url = await buildLlevarUrl({
        mesa,
        monto,
        tipoPago,
        mesero: userName,
        fecha: date,
        hora: time,
        negocio,
        ...(recibo.trim() ? { recibo: recibo.trim() } : {}),
        phone: num,
      })
      const neg = getNegocio(negocio)
      const waUrl = buildWhatsAppUrl(num, url, monto, neg.name)
      window.open(waUrl, '_blank')
      toast('Link enviado por WhatsApp')
      setTimeout(() => onBack(), 1500)
    } catch {
      toast('Error al generar el link', 'error')
    } finally {
      setSendingLink(false)
    }
  }

  async function handleCopiarMensaje() {
    if (!validate()) return
    setCopyingLink(true)
    setCopied(false)
    try {
      const { date, time } = now()
      const reciboVal = recibo.trim() || undefined
      const phoneNum = whatsapp.replace(/\D/g, '') || undefined
      const url = await buildLlevarUrl({
        mesa, monto, tipoPago,
        mesero: userName, fecha: date, hora: time, negocio,
        ...(reciboVal ? { recibo: reciboVal } : {}),
        ...(phoneNum ? { phone: phoneNum } : {}),
      })
      const neg = getNegocio(negocio)
      const msg = buildWhatsAppMessage(url, monto, neg.name, date, reciboVal)
      await navigator.clipboard.writeText(msg)
      setCopied(true)
      toast('Mensaje copiado al portapapeles')
      setTimeout(() => setCopied(false), 3000)
    } catch {
      toast('Error al copiar', 'error')
    } finally {
      setCopyingLink(false)
    }
  }

  function handleGenerarFactura() {
    if (!validate()) return
    onGenerarFactura({ mesa, monto, tipoPago, notas: notas.trim(), mesero: userName, negocio, recibo: recibo.trim() || undefined })
  }

  const neg = negocio ? getNegocio(negocio) : null
  const currentStep = negocio ? 1 : 0

  return (
    <div className="h-full bg-bg flex flex-col">
      <StatusBar
        title={neg ? `${neg.emoji} ${neg.name}` : '🧾 Nueva Solicitud'}
        subtitle={userName}
        onBack={negocio && !initial?.negocio ? () => setNegocio('') : onBack}
      />

      <div className="flex-1 px-4 pt-5 pb-8 max-w-sm mx-auto w-full overflow-y-auto">
        <StepIndicator current={currentStep} steps={STEPS} />

        <AnimatePresence mode="wait">
          {/* ── Paso 0: Selector de negocio ── */}
          {!negocio && (
            <motion.div
              key="negocio-select"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ duration: 0.25 }}
            >
              <div className="text-center mb-5">
                <h2 className="text-xl font-bold text-white">¿Para qué negocio?</h2>
                <p className="text-sm text-muted mt-1">Selecciona el establecimiento</p>
              </div>

              <div className="flex flex-col gap-5">
                {NEGOCIO_LIST.map((n) => (
                  <motion.button
                    key={n.id}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setPendingNegocio(n.id)}
                    className="border-2 border-white/10 rounded-xl p-5 flex items-center gap-4 transition-colors"
                    style={{ background: n.theme.headerBg, borderColor: `${n.theme.accent}30` }}
                  >
                    <img
                      src={getLogo(n.logoKey)}
                      alt={n.name}
                      className="h-14 w-14 object-contain rounded-lg"
                    />
                    <div className="text-left flex-1">
                      <p className="text-lg font-bold" style={{ color: n.theme.headerText }}>{n.name}</p>
                      <p className="text-xs mt-0.5" style={{ color: n.theme.accent }}>Solicitar factura</p>
                    </div>
                    <span className="text-2xl" style={{ color: n.theme.accent }}>→</span>
                  </motion.button>
                ))}
              </div>

              {/* Popup de confirmación de negocio */}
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
                              onClick={() => { setNegocio(pendingNegocio); setPendingNegocio(null) }}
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
            </motion.div>
          )}

          {/* ── Paso 1: Datos de la mesa ── */}
          {negocio && (
            <motion.div
              key="mesa-form"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ duration: 0.25 }}
            >
              <div className="text-center mb-5">
                <h2 className="text-xl font-bold text-white">Datos de la Orden</h2>
                <p className="text-sm text-muted mt-1">Ingresa la información de la orden</p>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.05 }}
                className="bg-surface border border-white/10 rounded-xl p-5"
              >
                {/* Recibo # (solo Mozzafiato) — primer campo, con validación Loyverse */}
                {negocio === 'mozzafiato' && (
                  <div className="mb-4">
                    <label className="block text-xs text-muted font-medium mb-1.5">
                      Recibo # <span className="text-red-400">*</span>
                      {validatingRecibo && <span className="ml-2 text-yellow-400 text-xs">⏳ Verificando...</span>}
                      {reciboValidated === true && <span className="ml-2 text-green-400 text-xs">✅ Verificado</span>}
                      {reciboValidated === false && <span className="ml-2 text-red-400 text-xs">❌ Error</span>}
                    </label>
                    <input
                      value={recibo}
                      onChange={(e) => { setRecibo(e.target.value); setReciboValidated(null); setReciboError(''); setManagerOverride(false); setExistingLinkCode(null); setExistingLinkUrl('') }}
                      onBlur={() => { if (recibo.trim()) handleValidateRecibo() }}
                      type="text"
                      inputMode="numeric"
                      placeholder="Ej: 1234"
                      className={`input text-center text-lg font-bold ${reciboValidated === false ? 'border-red-500' : reciboValidated === true ? 'border-green-500' : ''}`}
                      autoComplete="off"
                      autoFocus
                    />
                    {reciboError && <p className="text-red-400 text-xs mt-1">{reciboError}</p>}
                  </div>
                )}

                {/* Monto — grande y prominente */}
                <div className="mb-4">
                  <label className="block text-xs text-muted font-medium mb-1.5">Monto a Facturar</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-2xl font-bold text-white/40">$</span>
                    <input
                      value={monto}
                      onChange={(e) => setMonto(e.target.value)}
                      type="number"
                      inputMode="decimal"
                      placeholder="0.00"
                      step="0.01"
                      className="input text-center text-3xl font-bold py-4 pl-8"
                      autoComplete="off"
                    />
                  </div>
                </div>

                {/* Tipo de pago */}
                <div className="mb-4">
                  <label className="block text-xs text-muted font-medium mb-2">Tipo de Pago</label>
                  <div className="grid grid-cols-2 gap-2">
                    {TIPOS_PAGO.map((tp) => (
                      <motion.button
                        key={tp.clave}
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setTipoPago(tp.clave)}
                        className={`rounded-xl py-3 px-2 text-center border-2 font-semibold text-sm transition-colors ${
                          tipoPago === tp.clave
                            ? 'border-accent bg-accent/10 text-accent'
                            : 'border-white/10 bg-surface2 text-white'
                        }`}
                      >
                        <span className="block text-2xl mb-1">{tp.icon}</span>
                        {tp.label}
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* Notas */}
                <div className="mb-5">
                  <label className="block text-xs text-muted font-medium mb-1.5">Notas (opcional)</label>
                  <input
                    value={notas}
                    onChange={(e) => setNotas(e.target.value)}
                    placeholder="Ej: propina incluida, cliente pidió factura global..."
                    className="input"
                    autoComplete="off"
                  />
                </div>

                {/* WhatsApp del cliente */}
                <div className="mb-4">
                  <label className="block text-xs text-muted font-medium mb-1.5">
                    WhatsApp del cliente
                  </label>
                  <input
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    type="tel"
                    inputMode="tel"
                    placeholder="81 1234 5678"
                    className="input"
                    autoComplete="tel"
                  />
                </div>

                {/* Aviso de bloqueo + botón autorización */}
                {reciboBlocked && (
                  <div className="mb-3 p-3 rounded-lg bg-red-500/10 border border-red-500/30">
                    <p className="text-red-400 text-xs mb-2">
                      {reciboMissing
                        ? '⚠️ Se requiere número de recibo para continuar.'
                        : '⚠️ Recibo no validado. Los botones están bloqueados.'}
                    </p>
                    <button
                      onClick={() => setShowAuthModal(true)}
                      className="btn w-full text-sm font-bold bg-yellow-500/20 text-yellow-400 border border-yellow-500/30"
                    >
                      🔑 Solicitar autorización del gerente
                    </button>
                  </div>
                )}

                {/* Badge de override autorizado */}
                {managerOverride && (reciboValidated === false || !recibo.trim()) && (
                  <div className="mb-3 p-2 rounded-lg bg-yellow-500/10 border border-yellow-500/30 text-center">
                    <p className="text-yellow-400 text-xs">✅ Autorizado por <strong>{overrideManager}</strong></p>
                  </div>
                )}

                {/* Link existente detectado */}
                {existingLinkCode && (
                  <div className="mb-3 p-3 rounded-xl bg-blue-500/10 border border-blue-500/30">
                    <p className="text-blue-400 text-sm font-bold mb-1">🔗 Este recibo ya tiene un link</p>
                    <p className="text-blue-300/70 text-xs mb-3">No se puede generar otro. Reenvía el existente:</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => {
                          const num = whatsapp.replace(/\D/g, '')
                          if (num.length < 10) { toast('Ingresa un WhatsApp válido', 'error'); return }
                          const full = num.length === 10 ? `52${num}` : num
                          const neg2 = getNegocio(negocio)
                          const msg = encodeURIComponent(buildWhatsAppMessage(existingLinkUrl, monto, neg2.name, undefined, recibo.trim()))
                          window.open(`https://wa.me/${full}?text=${msg}`, '_blank')
                          toast('Link reenviado por WhatsApp')
                        }}
                        className="btn text-sm font-bold"
                        style={{ background: '#25D366', color: '#fff' }}
                      >
                        Reenviar WhatsApp
                      </button>
                      <button
                        onClick={async () => {
                          const neg2 = getNegocio(negocio)
                          const msg = buildWhatsAppMessage(existingLinkUrl, monto, neg2.name, undefined, recibo.trim())
                          await navigator.clipboard.writeText(msg)
                          setCopied(true)
                          toast('Mensaje copiado al portapapeles')
                          setTimeout(() => setCopied(false), 3000)
                        }}
                        className="btn text-sm font-bold bg-blue-500/20 text-blue-400 border border-blue-500/30"
                      >
                        {copied ? 'Copiado!' : 'Copiar mensaje'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Botones de acción (solo si no hay link existente) */}
                {!existingLinkCode && (
                  <div className="flex flex-col gap-3">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={handleEnviarWhatsApp}
                        disabled={sendingLink || copyingLink || reciboBlocked || validatingRecibo}
                        className="btn text-sm font-bold disabled:opacity-50"
                        style={{ background: '#25D366', color: '#fff' }}
                      >
                        {sendingLink ? 'Generando...' : 'Enviar WhatsApp'}
                      </button>
                      <button
                        onClick={handleCopiarMensaje}
                        disabled={sendingLink || copyingLink || reciboBlocked || validatingRecibo}
                        className="btn text-sm font-bold disabled:opacity-50 bg-blue-500/20 text-blue-400 border border-blue-500/30"
                      >
                        {copyingLink ? 'Generando...' : copied ? 'Copiado!' : 'Copiar mensaje'}
                      </button>
                    </div>

                    <div className="relative flex items-center my-1">
                      <div className="flex-1 border-t border-white/10" />
                      <span className="px-3 text-xs text-muted">o</span>
                      <div className="flex-1 border-t border-white/10" />
                    </div>

                    <button
                      onClick={handleGenerarFactura}
                      disabled={sendingLink || copyingLink || reciboBlocked || validatingRecibo}
                      className="btn w-full bg-surface2 border border-white/10 text-white text-sm"
                    >
                      Generar factura para el cliente
                    </button>
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Modal de autorización del gerente */}
      <AnimatePresence>
        {showAuthModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            onClick={() => setShowAuthModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-surface rounded-2xl p-6 w-full max-w-sm shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-white font-bold text-lg mb-1">🔑 Autorización de Gerente</h3>
              <p className="text-muted text-xs mb-4">
                El recibo no pasó la validación. Un gerente debe autorizar para continuar.
              </p>
              {reciboError && (
                <div className="mb-3 p-2 rounded bg-red-500/10 border border-red-500/20">
                  <p className="text-red-400 text-xs">{reciboError}</p>
                </div>
              )}
              <div className="mb-3">
                <label className="block text-xs text-muted font-medium mb-1">PIN del Gerente</label>
                <input
                  value={authPin}
                  onChange={(e) => setAuthPin(e.target.value)}
                  type="password"
                  inputMode="numeric"
                  placeholder="****"
                  className="input text-center text-lg tracking-widest"
                  autoComplete="off"
                  autoFocus
                />
              </div>
              <div className="mb-4">
                <label className="block text-xs text-muted font-medium mb-1">Motivo</label>
                <input
                  value={authMotivo}
                  onChange={(e) => setAuthMotivo(e.target.value)}
                  type="text"
                  placeholder="Ej: Descuento autorizado, ajuste de cuenta..."
                  className="input text-sm"
                  autoComplete="off"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => { setShowAuthModal(false); setAuthPin(''); setAuthMotivo('') }}
                  className="btn bg-surface2 border border-white/10 text-muted text-sm"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleAuthSubmit}
                  className="btn text-sm font-bold"
                  style={{ background: '#C45C2C', color: '#fff' }}
                >
                  Autorizar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ── Step Indicator ─────────────────────────────────────────
export function StepIndicator({ current, steps }: { current: number; steps: string[] }) {
  return (
    <div className="flex items-center justify-center gap-2 py-3 mb-3">
      {steps.map((_, i) => (
        <motion.div
          key={i}
          animate={{
            width:      i === current ? 24 : 8,
            background: i < current ? '#34d399' : i === current ? '#3b82f6' : 'rgba(255,255,255,0.15)',
          }}
          className="h-2 rounded-full"
          transition={{ duration: 0.3 }}
        />
      ))}
    </div>
  )
}
