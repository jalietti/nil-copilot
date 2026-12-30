import { ImageResponse } from 'next/og'

export const alt = 'Rookie Pitch: brand deals that fit who you are'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// Colors are the dark band tokens from globals.css, which this can't read.
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          background: '#16212a',
          color: '#e7ecef',
        }}
      >
        <div style={{ fontSize: 36 }}>Rookie Pitch</div>
        <div style={{ display: 'flex', fontSize: 104, lineHeight: 1.05, letterSpacing: -3 }}>
          Brand deals that fit who you are.
        </div>
        <div style={{ display: 'flex', fontSize: 34, color: '#f08a99' }}>
          Made by athletes, for athletes. Open to anyone.
        </div>
      </div>
    ),
    size,
  )
}
