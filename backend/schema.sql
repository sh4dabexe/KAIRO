CREATE TABLE IF NOT EXISTS public.kairo_planners (
 owner_id text PRIMARY KEY,
 planner jsonb NOT NULL,
 revision integer NOT NULL DEFAULT 1,
 changed_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.kairo_planners FROM PUBLIC;
CREATE TABLE IF NOT EXISTS public.kairo_credentials (
 owner_id text PRIMARY KEY,
 sealed_key text NOT NULL,
 suffix text NOT NULL,
 model text NOT NULL
);
REVOKE ALL ON public.kairo_credentials FROM PUBLIC;
