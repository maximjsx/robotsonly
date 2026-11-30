import { forward } from './_forward.js';

export const GET = request => forward(request, '/api/wall');
