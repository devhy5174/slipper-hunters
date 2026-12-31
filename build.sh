#!/bin/sh
echo "var SUPABASE_CONFIG = { url: \"$SUPABASE_URL\", anonKey: \"$SUPABASE_ANON_KEY\" };" > config.js
