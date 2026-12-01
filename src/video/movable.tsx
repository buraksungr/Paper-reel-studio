/**
 * v1.1.0 — NESNE TAŞIMA MODU (Ekrandaki Nesneleri Hareket Ettir).
 *
 * `Movable`, bir şablonun mutlak konumlu bloğunu (başlık şeridi, rozet,
 * ızgara, ipucu kutusu, alt şerit…) sarar ve proje ayarlarında saklanan
 * özel `(x, y)` kaymasını `transform: translate(...)` olarak uygular.
 *
 * - ÖNİZLEME: `layout.edit` true iken öğe pointer ile sürüklenir; hareket
 *   `layout.onOffset(id, x, y)` üzerinden store'a yazılır (ayarlar ile
 *   kalıcılaştırılır) ve aynı karede tüm katmanlara yansır.
 * - FFmpeg RENDER + KAPAK PNG: render servisi aynı `layout.offsets`
 *   haritasını inputProps ile geçirir; `edit` kapalı gelir, yalnızca
 *   transform uygulanır → önizleme ile birebir aynı yerleşim.
 * - Mod KAPALI: handler'lar hiç bağlanmaz; tıklama/scrub davranışı bozulmaz.
 *
 * Koordinat dönüşümü: sahne kökü (`data-stage-root`, 1080 tasarım px)
 * ekran üzerindeki gerçek genişliğine oranlanır; böylece Player'ın kendi
 * ölçeğinden bağımsız olarak sürükleme 1:1 tasarım pikseli üretir.
 */
import React, { useCallback, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import type { ElementOffsets } from '@shared/types'

export interface LayoutProps {
  /** öğe kimliği → (x, y) tasarım pikseli kayması */
  offsets?: ElementOffsets
  /** taşıma modu açık mı? (yalnızca canlı önizlemede true) */
  edit?: boolean
  /** ızgaraya yapışma adımı (0 = serbest) */
  snap?: number
  /** sürükleme sırasında store'a yazılır */
  onOffset?: (id: string, x: number, y: number) => void
}

const STAGE_DESIGN_WIDTH = 1080

export const Movable: React.FC<{
  id: string
  layout?: LayoutProps
  style: CSSProperties
  children?: React.ReactNode
}> = ({ id, layout, style, children }) => {
  const off = layout?.offsets?.[id]
  const dx = off?.x ?? 0
  const dy = off?.y ?? 0
  const edit = layout?.edit === true
  const [selected, setSelected] = useState(false)
  const drag = useRef<{ px: number; py: number; ox: number; oy: number; scale: number } | null>(null)

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!edit || e.button !== 0) return
      const root = e.currentTarget.closest('[data-stage-root]') as HTMLElement | null
      const rootW = root?.getBoundingClientRect().width || STAGE_DESIGN_WIDTH
      drag.current = { px: e.clientX, py: e.clientY, ox: dx, oy: dy, scale: rootW / STAGE_DESIGN_WIDTH }
      setSelected(true)
      e.currentTarget.setPointerCapture(e.pointerId)
      e.stopPropagation()
      e.preventDefault()
    },
    [edit, dx, dy]
  )

  const onPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const d = drag.current
      if (!d || !layout?.onOffset) return
      const step = layout.snap && layout.snap > 0 ? layout.snap : 1
      const nx = Math.round((d.ox + (e.clientX - d.px) / d.scale) / step) * step
      const ny = Math.round((d.oy + (e.clientY - d.py) / d.scale) / step) * step
      layout.onOffset(id, nx, ny)
    },
    [id, layout]
  )

  const onPointerUp = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    drag.current = null
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      /* yakalama zaten bırakılmış */
    }
  }, [])

  const transform = `translate(${dx}px, ${dy}px)${style.transform ? ` ${style.transform}` : ''}`

  return (
    <div
      data-movable-id={edit ? id : undefined}
      style={{
        ...style,
        transform,
        cursor: edit ? 'move' : style.cursor,
        outline: edit && selected ? '3px dashed rgba(196, 62, 47, 0.95)' : style.outline,
        outlineOffset: edit && selected ? 6 : style.outlineOffset
      }}
      onPointerDown={edit ? onPointerDown : undefined}
      onPointerMove={edit ? onPointerMove : undefined}
      onPointerUp={edit ? onPointerUp : undefined}
      onPointerCancel={edit ? onPointerUp : undefined}
    >
      {children}
    </div>
  )
}
