import { keyedUniform } from '../simulation/random'

const palette = [
  ['#e0eaff','#355890'], ['#d8efe8','#22675e'], ['#efe6ff','#7053a2'],
  ['#fbe5db','#a7503c'], ['#e4e9ef','#44506a'],
] as const

export function Portrait({id}: {id:string}) {
  const style = Math.floor(keyedUniform(id,'portrait')*10)
  const [back, jacket] = palette[style%palette.length]!
  const ink = '#232939'
  return <svg className="portrait" viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="32" fill={back}/>
    {style%2===0 && <path d="M18 23q-2 14-6 21 19 9 40-1-6-9-6-20" fill={ink}/>}
    <path d="M26 33v11l-8 4 14 15 15-15-9-4V33" fill="#efa982"/>
    <path d="M9 54q1-6 16-10l7 8 7-8q14 4 16 10a32 32 0 0 1-46 0" fill={jacket}/>
    <path d="m23 44 9 8 9-8-9 19z" fill="white"/>
    <path d="M20 24c-5-2-3 8 1 8q3 9 11 9t11-9c5 0 6-10 1-8Q45 9 32 9T20 24" fill="#ffd0ab"/>
    <path d={style%2===0 ? 'M18 25C12 7 37 1 40 11q9 1 6 14l-3 2q-1-8-7-11-7 7-15 7l-1 5z' :
      'M18 25q-4-10 2-12 3-8 18-6l6-1-2 5q7 2 4 13l-3 3q0-6-4-10-9 4-17 2l-2 8z'} fill={ink}/>
    <g fill="none" stroke={ink} strokeWidth="1.6" strokeLinecap="round">
      <path d="M26 26v1m11-1v1m-8 7q3 2 6-1"/>
      {style>=6 && <path d="M22 24h8v3a4 4 0 0 1-8 0zm12 0h8v3a4 4 0 0 1-8 0zm-4 2h4"/>}
    </g>
  </svg>
}
