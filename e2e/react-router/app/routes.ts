import { type RouteConfig, index, route } from '@react-router/dev/routes';

export default [
  index('routes/home.tsx'),
  route('other', 'routes/other.tsx'),
  route('server-write', 'routes/server-write.tsx'),
] satisfies RouteConfig;
