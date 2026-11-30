import { forward } from './_forward.js';

export const POST = request => forward(request, '/api/answer');
