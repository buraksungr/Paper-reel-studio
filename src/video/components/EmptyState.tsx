import React from 'react'
import { AbsoluteFill } from 'remotion'
import { COLORS } from '@shared/theme'
import { PaperBackground, display, sans } from '../styles'

/**
 * İçerik listesi boşsa (eski kayıt, eksik Gemini yanıtı, hiç soru eklenmemiş
 * proje…) sahne çökmez; kullanıcıya ne yapacağını söyleyen statik bir kart
 * çizilir.
 */
export const EmptyState: React.FC<{
  label: string
  hint: string
  background?: string
  fontColor?: string
  waiting?: string
}> = ({ label, hint, background, fontColor, waiting }) => (
  <PaperBackground background={background ?? COLORS.paper} fontColor={fontColor ?? COLORS.ink}>
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 30, padding: 100, boxSizing: 'border-box' }}>
      <div style={{ ...display, fontSize: 78, lineHeight: 0.98, textAlign: 'center' }}>{label}</div>
      <div style={{ ...sans, fontSize: 32, lineHeight: 1.3, textAlign: 'center', opacity: 0.85 }}>{hint}</div>
      <div
        style={{
          ...sans,
          fontWeight: 800,
          fontSize: 24,
          letterSpacing: '0.2em',
          color: COLORS.ink,
          backgroundColor: COLORS.white,
          border: `5px solid ${COLORS.ink}`,
          padding: '14px 26px'
        }}
      >
        {waiting ?? 'İÇERİK BEKLENİYOR'}
      </div>
    </AbsoluteFill>
  </PaperBackground>
)
