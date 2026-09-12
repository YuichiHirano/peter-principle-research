import { executeBatch, type BatchRequest, type BatchMessage } from './batch'
const scope = globalThis as unknown as { onmessage: (event: MessageEvent<BatchRequest>) => void; postMessage: (message: BatchMessage) => void }
scope.onmessage = (event) => executeBatch(event.data, (message) => scope.postMessage(message))
