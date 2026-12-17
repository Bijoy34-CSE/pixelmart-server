import { createClient } from "@supabase/supabase-js";
import { config } from "./index";

// service key is server-only; it can read the private bucket, so it never leaves this app
const supabase = createClient(config.supabaseUrl, config.supabaseServiceKey, {
  auth: { persistSession: false },
});

export const storage = supabase.storage.from(config.supabaseBucket);