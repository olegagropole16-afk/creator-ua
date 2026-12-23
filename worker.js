import api from './backend/src/index.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/health' || pathname.startsWith('/api/')) {
      return api.fetch(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
