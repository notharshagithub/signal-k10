"use client";

import React, { useState } from "react";
import { Activity } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ANALYST_ROLE } from "@/lib/auth/roles";

const INPUT =
  "w-full rounded-sm border border-border-default bg-surface-primary px-3 py-2 text-sm text-text-primary";

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    const form = new FormData(event.currentTarget);
    const supabase = createClient();
    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: String(form.get("email")),
      password: String(form.get("password")),
    });

    if (signInError || data.user?.app_metadata?.role !== ANALYST_ROLE) {
      if (!signInError) await supabase.auth.signOut();
      setError(signInError?.message ?? "This account does not have access.");
      setBusy(false);
      return;
    }
    window.location.assign("/dashboard");
  }

  return (
    <main className="flex min-h-full items-center justify-center p-6">
      <Card className="w-full max-w-sm p-6">
        <div className="mb-6 flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-sm bg-accent-secondary text-white">
            <Activity className="h-4 w-4" strokeWidth={2.5} />
          </div>
          <h1 className="text-base font-bold tracking-tight">Signal Intelligence</h1>
        </div>
        <form onSubmit={signIn} className="space-y-3">
          <label className="block text-[13px] text-text-secondary">
            Email
            <input name="email" type="email" required autoComplete="email" className={INPUT} />
          </label>
          <label className="block text-[13px] text-text-secondary">
            Password
            <input name="password" type="password" required autoComplete="current-password" className={INPUT} />
          </label>
          {error && <p className="text-[13px] text-accent-red">{error}</p>}
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
