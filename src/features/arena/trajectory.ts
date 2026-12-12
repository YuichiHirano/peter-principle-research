import { HEADS, type Market } from './enterprise'
import { DEFAULT_SETUP, startMarket, stepMarket, stepFirms, type Setup, type Frame } from './game'
import { recordStrength, type Strength } from './strength'

export const COMPARISON_SETUP:Setup = {...DEFAULT_SETUP, mobility:0, aptitudeNoise:15}

function seats(market:Market) {
  return market.companies.map(c=>c.seats.slice(0,HEADS))
}
type Chairs=ReturnType<typeof seats>
export type Period = Frame & {firms:Strength[]; closed:Strength[];chairs:Chairs;original:Chairs}
interface Run {
  detailed:boolean
  state:Market
  baseline:Market
  frames:Period[]
  at:number
}

export function nextPeriod(run:Run, setup:Setup):Run {
  const {state,baseline,frames,at}=run
  if(at+1<frames.length) return {...run,at:at+1}
  const actual=stepMarket(state,setup,run.detailed)
  const control=setup.mobility===0 ? actual.state : stepFirms(baseline,{...setup,mobility:0})
  const period={...actual.frame,
    chairs:seats(actual.state),
    original:frames[0]?.original ?? seats(state),
    firms:recordStrength(actual.state,frames[at]?.firms),
    closed:recordStrength(control,frames[at]?.closed)}
  return {detailed:run.detailed,state:actual.state,baseline:control,frames:[...frames,period],at:at+1}
}
export function initial(setup:Setup,detailed=true):Run {
  const state=startMarket(setup)
  const baseline=setup.mobility===0 ? state : startMarket({...setup,mobility:0})
  return nextPeriod({detailed,state,baseline,frames:[],at:-1},setup)
}
