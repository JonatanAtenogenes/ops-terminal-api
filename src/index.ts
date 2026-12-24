import { serve } from '@hono/node-server';
import { createApp } from './app';
import { env } from './lib/env';
import { supabase } from './lib/supabase';
import { createRepositories } from './repositories';

const app = createApp(createRepositories(supabase), env.API_KEY);

serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`ops-terminal-api listening on http://localhost:${info.port}`);
});
