import { CHECKS, replicate, type Schedule } from './replication'

self.onmessage = ({ data }: MessageEvent<Schedule>) => {
  for (let i = 1; i <= CHECKS; i++) self.postMessage(replicate(data,i))
}
