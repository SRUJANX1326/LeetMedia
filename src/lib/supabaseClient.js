import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  // eslint-disable-next-line no-console
  console.warn('Supabase env vars are missing. Copy .env.example to .env and fill in your project values.');
}

export const supabase = createClient(url, anonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true
  }
});

export const BUCKETS = {
  video: import.meta.env.VITE_BUCKET_VIDEOS || 'videos',
  music: import.meta.env.VITE_BUCKET_MUSIC || 'music',
  image: import.meta.env.VITE_BUCKET_IMAGES || 'images'
};
