// The person at this keyboard and mouse.

import { sampleFrame } from '../InputHandler.js';
import { createHumanController } from './humanController.js';

export const localController = createHumanController(sampleFrame, { isLocal: true });
