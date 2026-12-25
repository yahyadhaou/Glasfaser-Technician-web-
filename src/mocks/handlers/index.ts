import { authHandlers } from './auth';
import { evidenceHandlers } from './evidence';
import { jobHandlers } from './jobs';

/** Every mocked endpoint. Each file mirrors one backend module (auth, work-orders, evidence). */
export const handlers = [...authHandlers, ...jobHandlers, ...evidenceHandlers];
