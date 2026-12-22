import { createClient } from '@supabase/supabase-js';

// The project this app saves to. The publishable key is meant to be public: the database's
// row security decides what each signed-in person can read. Environment variables override both.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://oppfbwqgzxdsbcmwgyll.supabase.co';
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_ONVPpH3cEhSpPxXppl0A5A_ZNqiSTs5';
export const supabase = url && key ? createClient(url, key) : null;
