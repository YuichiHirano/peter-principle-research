import { getCurrentFit, getFitBand, type Employee } from '../../domain/organization'
import { DIVISIONS, HEADS, type Market } from './enterprise'

const low = (e:Employee) => getFitBand(getCurrentFit(e)) === 'low'
const star = (e:Employee) => e.role==='contributor' && e.abilities.contributor>=70
const empty = {promoted:0,lowPromoted:0,incoming:0,outgoing:0,starNet:0}
export type Strength = typeof empty & {
  heads:number; low:number; initialLow:number; headPeriods:number; lowPeriods:number
  frontTotal:number; output:number; index:number; frontIndex:number; leadership:number; quarterIndex:number
  lowDirectors:number; lowManagers:number
}

export function recordStrength(state:Market, previous?:Strength[]) {
  return state.companies.map((c,i):Strength => {
    const prev=previous?.[i]
    let heads=0,lowDirectors=0,lowManagers=0
    for(let k=0;k<HEADS;k++) {
      const e=c.seats[k]
      if(!e) continue
      heads++
      if(low(e)) {
        if(k<DIVISIONS) lowDirectors++
        else lowManagers++
      }
    }
    const lowCount=lowDirectors+lowManagers
    const frontTotal=(prev?.frontTotal??0)+c.front
    const output=(prev?.output??0)+c.output
    const scale=100/(state.base*state.turn)
    const result={
      ...empty,...prev,heads,low:lowCount,lowDirectors,lowManagers,
      initialLow:state.initialLow,
      headPeriods:(prev?.headPeriods??0)+heads,lowPeriods:(prev?.lowPeriods??0)+lowCount,
      frontTotal,output,index:scale*output,frontIndex:scale*frontTotal,
      leadership:scale*(output-frontTotal),quarterIndex:100*c.output/state.base,
    }
    result.promoted+=c.promoted.length
    result.lowPromoted+=c.promoted.filter(low).length
    result.incoming+=c.incoming.length
    result.outgoing+=c.outgoing.length
    result.starNet+=c.incoming.filter(star).length-c.outgoing.filter(star).length
    return result
  })
}
