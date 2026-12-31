
const SUPABASE_URL = "https://uggjtnyretgbfdapajnx.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_EQc2DmPbjOf2ccHBrK8wBg_7fI-QmNS";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);
console.log("Supabase initialized:", !!supabaseClient);