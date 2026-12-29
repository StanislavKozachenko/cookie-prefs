import { type RouteConfig, index, route } from '@react-router/dev/routes';

export default [
  index('routes/home.tsx'),
  route('other', 'routes/other.tsx'),
  route('html-class', 'routes/html-class.tsx'),
  route('server-write', 'routes/server-write.tsx'),
  route('dev-checks', 'routes/dev-checks.tsx'),
] satisfies RouteConfig;
