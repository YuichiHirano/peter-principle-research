const colors: Record<string, string> = {
  own: '#295cf2', merit: '#ef7547', nova: '#7453d7', blend: '#d64580', chance: '#0b9e8c',
}

export function firmColor(id: string) {
  return colors[id] ?? '#526076'
}

const marks = {
  own: <path fill="currentColor" d="M3 16 14 3h7L10 16v13H3zm10 1L24 4a9 9 0 0 1-3 17h-8z"/>,
  merit: <path fill="currentColor" d="M1 27 13 4h7L8 27zm10 0L23 4l8 23h-8l-2-7-3 7z"/>,
  nova: <g fill="currentColor">
    <path d="m2 28 3-24h7l8 13 2-13h8l-3 24h-7l-8-13-2 13z"/>
  </g>,
  blend: <g fill="currentColor">
    <circle cx="11" cy="11" r="9"/><circle cx="21" cy="21" r="9" opacity=".73"/>
  </g>,
  chance: <path stroke="currentColor" fill="none" strokeWidth="6" d="M26 10a12 12 0 1 0 0 12M30 16H15"/>,
}

export function FirmMark({id}: {id:string}) {
  return <svg viewBox="0 0 32 32" aria-hidden="true" className="firm-mark" color={firmColor(id)}>{marks[id as keyof typeof marks]}</svg>
}
