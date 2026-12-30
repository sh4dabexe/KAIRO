"use client";
import {
  useEffect,
  useLayoutEffect,
  useState,
  useRef,
  FormEvent,
  ReactNode,
} from "react";
import {
  House,
  Layers,
  CalendarDays,
  ChartNoAxesColumn,
  Plus,
  Clock3,
  Check,
  X,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Repeat2,
  CalendarClock,
  CircleCheck,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Trash2,
} from "lucide-react";
import {
  Goal,
  Planner,
  areas,
  asDate,
  iso,
  monthDays,
  sample,
  due,
  newGoal,
  removeGoal,
} from "@kairo/shared/planner";
import { auth, request, watch } from "../lib/cloud";
import {
  personalPlan,
  readSignup,
  rememberSignup,
  initialImport,
  type SampleSession,
  type SignupDraft,
} from "../lib/sample";
import { Avatar, Profile } from "./profile";
import { Assistant } from "./assistant";
import { ApkDownload } from "./apk-download";
import { Progress } from "./progress";
import { sections } from "@kairo/shared/planner";
import { FocusTimer } from "./timer";
import { Art, Brand } from "./art";
import { DateField } from "./date-field";
import { Capacitor } from "@capacitor/core";
import { ClockField } from "./clock-field";

const tabs = ["Today", "Life areas", "Calendar", "Progress"];
const days = [0, 1, 2, 3, 4, 5, 6];
const label = (date: string) =>
  asDate(date).toLocaleDateString("en", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
function Sheet({
  children,
  close,
}: {
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const title = dialog.querySelector("h2");
    if (title) {
      title.id = "sheet-heading";
      dialog.setAttribute("aria-labelledby", title.id);
    }
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label="Planner"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="inside">
        <div className="closeWrap">
          <button aria-label="Close" className="x" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function PlannerSkeleton() {
  return (
    <main
      className="app home skeleton"
      aria-busy="true"
      aria-label="Opening your planner"
    >
      <div className="panel" aria-hidden="true">
        <header className="sky">
          <div className="line">
            <Brand />
            <i className="ghost avatar" />
          </div>
          <h1>
            <i className="ghost greeting" />
          </h1>
          <div className="date">
            <i className="ghost short" />
          </div>
          <div className="scene" />
          <div className="summary">
            <i className="ghost ring" />
            <i className="ghost" />
          </div>
        </header>
      </div>
      <article data-tab="0" aria-hidden="true">
        {[3, 2].map((n) => (
          <section className="checklist" key={n}>
            <div className="line">
              <i className="ghost short" />
            </div>
            <div className="rows">
              {Array.from({ length: n }, (_, i) => (
                <div className="task" key={i}>
                  <i className="ghost" />
                  <i className="ghost" />
                </div>
              ))}
            </div>
          </section>
        ))}
      </article>
    </main>
  );
}

export default function Home() {
  const [screen, S] = useState("restoring"),
    [today, T] = useState(iso()),
    [date, D] = useState(today);
  const [plan, P] = useState<Planner>({ name: "", goals: [] }),
    [sampleSession, setSampleSession] = useState<SampleSession | null>(null);
  const demo = sampleSession !== null;
  const transfer = useRef<SignupDraft | null>(null);
  const googleKey = "kairo:google-sample";
  function googleLogin() {
    void run(async () => {
      const home =
        Capacitor.getPlatform() === "android"
          ? "https://kairoupgrade.vercel.app/android-return.html"
          : window.location.origin + "/";
      const id = crypto.randomUUID();
      if (sampleSession) {
        sessionStorage.setItem(
          googleKey,
          JSON.stringify({
            id,
            sampleSession,
            plan,
            screen,
            created: Date.now(),
          }),
        );
      }
      const result = await auth.signIn.social({
        provider: "google",
        callbackURL: home + "?google=return",
        newUserCallbackURL:
          home +
          "?google=" +
          (sampleSession && screen === "signup" ? id : "new"),
        errorCallbackURL: home + "?google=cancel",
      });
      if (result.error) {
        if (sampleSession) sessionStorage.removeItem(googleKey);
        throw Error("Google sign-in couldn’t start. Retry or use email.");
      }
    });
  }
  const [tab, B] = useState(0),
    [area, A] = useState(-1),
    [sheet, H] = useState(""),
    [draft, G] = useState<Goal>();
  const [error, E] = useState(""),
    [busy, W] = useState(false),
    [live, L] = useState("Connecting");
  const [email, Email] = useState(""),
    [undo, U] = useState<Planner>();
  const editing = useRef(0),
    rev = useRef(0),
    session = useRef(0),
    pending = useRef(false);
  const [removalDay, setRemovalDay] = useState<string>();
  const bar = useRef<HTMLElement>(null);
  const [saving, setSaving] = useState(false);
  useLayoutEffect(() => {
    const nav = bar.current;
    const current = nav?.querySelector<HTMLElement>("[aria-current]");
    if (!nav || !current) return;
    const position = () => {
      nav.style.setProperty("--pill-x", current.offsetLeft + "px");
      nav.style.setProperty("--pill-y", current.offsetTop + "px");
      nav.style.setProperty("--pill-width", current.offsetWidth + "px");
      nav.style.setProperty("--pill-height", current.offsetHeight + "px");
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(nav);
    for (const button of nav.querySelectorAll("button"))
      observer.observe(button);
    return () => observer.disconnect();
  }, [tab, screen, demo]);
  function clearTransfer() {
    transfer.current = null;
    rememberSignup(null);
  }
  async function load(owner?: string) {
    const id = session.current;
    if (owner) S("loadingPlan");
    const r = await request("/planner");
    if (id !== session.current || r.revision < rev.current) return;
    if (owner) {
      const draft = transfer.current ?? readSignup();
      const imported = initialImport(draft, owner, r);
      if (imported) {
        // Insert only. A concurrent save returns a conflict instead of being overwritten.
        const saved = await request("/planner", {
          revision: 0,
          planner: imported,
        });
        if (id !== session.current) return;
        r.planner = imported;
        r.revision = saved.revision;
      }
      if (draft) clearTransfer();
      setSampleSession(null);
      nav(0);
      if (!r.planner) P({ name: "", goals: [] });
    }
    rev.current = r.revision;
    U(undefined);
    if (r.planner) {
      P(r.planner);
      S("app");
    } else S("name");
  }
  async function restore() {
    const id = ++session.current;
    E("");
    S("restoring");
    try {
      const google = new URLSearchParams(window.location.search).get("google");
      const { data, error } = await auth.getSession();
      if (id !== session.current) return;
      if (error && error.status !== 401)
        throw Error(
          "Couldn’t check your session. Check your connection and retry.",
        );
      if (google) {
        const saved = JSON.parse(sessionStorage.getItem(googleKey) ?? "null");
        if (saved && Date.now() - saved.created < 1800000) {
          if (!data?.user) {
            setSampleSession(saved.sampleSession);
            P(saved.plan);
            S(saved.screen);
          } else if (saved.id === google && saved.screen === "signup") {
            const name =
              saved.plan.name === saved.sampleSession.original.name
                ? (data.user.name?.trim() || "Ascender").slice(0, 40)
                : saved.plan.name;
            transfer.current = {
              owner: data.user.id,
              planner: personalPlan(saved.sampleSession, saved.plan, name),
            };
            rememberSignup(transfer.current);
          }
        } else if (!data?.user) S("welcome");
        sessionStorage.removeItem(googleKey);
        window.history.replaceState(null, "", "/");
        if (!data?.user) {
          E("Google sign-in didn’t finish. Try again or use email.");
          return;
        }
      }
      if (!data?.user) {
        S("welcome");
        return;
      }
      if (google && !data.user.emailVerified) {
        Email(data.user.email);
        authScreen(
          "verify",
          "Verify your email to continue. Request a code below.",
        );
        return;
      }
      await load(data.user.id);
    } catch (err) {
      if (id !== session.current) return;
      E(err instanceof Error ? err.message : "Unable to restore your session.");
      S("retry");
    }
  }
  useEffect(() => {
    void restore();
    let timer: number;
    function refreshDay() {
      window.clearTimeout(timer);
      const now = new Date();
      const next = new Date(now);
      next.setHours(24, 0, 0, 0);
      T(iso(now));
      timer = window.setTimeout(
        refreshDay,
        next.getTime() - now.getTime() + 50,
      );
    }
    refreshDay();
    document.addEventListener("visibilitychange", refreshDay);
    window.addEventListener("focus", refreshDay);
    return () => {
      session.current++;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refreshDay);
      window.removeEventListener("focus", refreshDay);
    };
  }, []);
  useEffect(() => {
    if (screen !== "app" || demo) return;
    L("Connecting");
    return watch(
      (n) => {
        L("Live");
        if (n > rev.current && !pending.current)
          load().catch(() => L("Refresh needed"));
      },
      () => L("Live updates paused"),
    );
  }, [demo, screen]);
  function close() {
    H("");
    E("");
    G(undefined);
  }
  function nav(tab: number) {
    B(tab);
    A(-1);
    D(today);
    close();
    window.scrollTo(0, 0);
  }
  function open(key: string) {
    if (key === "profile") editing.current = rev.current;
    E("");
    H(key);
  }
  async function run(fn: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    W(true);
    E("");
    try {
      await fn();
    } catch (e) {
      E(e instanceof Error ? e.message : "Unable to connect.");
    } finally {
      pending.current = false;
      setSaving(false);
      W(false);
    }
  }
  function save(next: Planner, assistant = false) {
    return run(async () => {
      if (!demo) {
        setSaving(true);
        const r = await request("/planner", {
          revision: rev.current,
          planner: next,
        });
        rev.current = r.revision;
      }
      U(assistant ? plan : undefined);
      P(next);
      S("app");
      close();
    });
  }
  function edit(g: Goal) {
    editing.current = rev.current;
    G(g);
    open("edit");
  }
  function add(
    daily: boolean,
    a = area < 0 ? 2 : area,
    when = tab === 2 ? date : today,
  ) {
    edit(newGoal(a, when, daily));
  }
  function sampleAuth(next: "login" | "signup") {
    close();
    S(next);
    window.scrollTo(0, 0);
  }
  function exitSample() {
    if (sampleSession && plan !== sampleSession.original) open("exit");
    else logout();
  }
  const [notice, notify] = useState("");
  const [cooldown, tick] = useState(0);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => tick(cooldown - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  function authScreen(next: string, message = "") {
    E("");
    notify(message);
    S(next);
    window.scrollTo(0, 0);
  }
  function sendCode(reset: boolean) {
    void run(async () => {
      const address = email.trim();
      const r = reset
        ? await auth.emailOtp.requestPasswordReset({ email: address })
        : await auth.emailOtp.sendVerificationOtp({
            email: address,
            type: "email-verification",
          });
      if (r.error)
        throw Error(r.error.message || "Couldn’t send a code. Please retry.");
      tick(30);
      authScreen(
        reset ? "reset" : "verify",
        reset
          ? "If this address has an account, check your inbox for a reset code."
          : "Check your inbox for a verification code.",
      );
    });
  }
  function confirmCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const otp = String(fields.get("code")).trim();
    void run(async () => {
      const address = email.trim();
      if (screen === "reset") {
        const r = await auth.emailOtp.resetPassword({
          email: address,
          otp,
          password: String(fields.get("password")),
        });
        if (r.error)
          throw Error(
            r.error.message || "Check the code or request a new one.",
          );
        authScreen("login", "Password updated. Log in with your new password.");
        return;
      }
      const r = await auth.emailOtp.verifyEmail({ email: address, otp });
      if (r.error)
        throw Error(r.error.message || "Check the code or request a new one.");
      const current = await auth.getSession({
        query: { disableCookieCache: true },
      });
      if (!current.data?.user?.emailVerified) {
        authScreen("login", "Email verified. Please log in.");
        return;
      }
      try {
        await load(current.data.user.id);
      } catch (err) {
        S("retry");
        throw err;
      }
    });
  }
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const password = String(fields.get("password"));
    const newPlan =
      screen === "signup" && sampleSession
        ? personalPlan(
            sampleSession,
            plan,
            String(fields.get("name") ?? "").trim(),
          )
        : null;
    session.current++;
    await run(async () => {
      const r =
        screen === "signup"
          ? await auth.signUp.email({
              email: email.trim(),
              password,
              name: newPlan?.name ?? "KAIRO",
            })
          : await auth.signIn.email({
              email: email.trim(),
              password,
              rememberMe: true,
            });
      if (r.error?.code === "EMAIL_NOT_VERIFIED") {
        tick(30);
        authScreen("verify", "Check your inbox for a verification code.");
        return;
      }
      if (r.error)
        throw Error(r.error.message || "Check your email and password.");
      if (newPlan && r.data?.user?.id) {
        transfer.current = { owner: r.data.user.id, planner: newPlan };
        rememberSignup(transfer.current);
      }
      if (screen === "signup" && r.data?.user && !r.data.user.emailVerified) {
        tick(30);
        authScreen("verify", "Check your inbox for a verification code.");
        return;
      }
      const current = await auth.getSession();
      if (current.error) {
        S("retry");
        throw Error("Couldn’t load your session. Please retry.");
      }
      if (!current.data?.user) {
        if (screen === "signup") {
          authScreen("verify", "Check your inbox for a verification code.");
          return;
        }
        authScreen("login");
        E(
          "Your session could not be saved. Allow cookies for this site and try again.",
        );

        return;
      }
      try {
        await load(current.data.user.id);
      } catch (e) {
        S("retry");
        throw e;
      }
    });
  }
  function logout() {
    run(async () => {
      if (!demo) {
        const r = await auth.signOut();
        if (r.error) throw Error("Sign out failed. Please retry.");
      }
      session.current++;
      rev.current = 0;
      P({ name: "", goals: [] });
      setSampleSession(null);
      clearTransfer();
      Email("");
      U(undefined);
      authScreen("welcome");
      nav(0);
    });
  }
  const alert = error && <p role="alert">{error}</p>;
  if (screen === "loadingPlan") return <PlannerSkeleton />;
  if (screen === "restoring" || screen === "retry")
    return (
      <main className="restore">
        <Brand />
        {screen === "restoring" ? (
          <p role="status">
            <LoaderCircle className="spinner" size={20} />
            Opening your planner…
          </p>
        ) : (
          <div className="surface">
            <h1>Couldn’t open your planner</h1>
            {alert}
            <button className="primary" onClick={restore}>
              Retry
            </button>
            <button
              onClick={() => {
                E("");
                S("login");
              }}
            >
              Log in again
            </button>
          </div>
        )}
      </main>
    );
  if (screen !== "app")
    return (
      <main className={screen === "welcome" ? "welcome" : "welcome authPage"}>
        <div className="sky">
          <Brand />
          <div className="intro">
            <h1>
              {screen === "forgot"
                ? "Forgot password?"
                : screen === "verify"
                  ? "Verify your email"
                  : screen === "reset"
                    ? "Set a new password"
                    : screen === "welcome"
                      ? "One day at a time."
                      : screen === "name"
                        ? "What should we call you?"
                        : screen === "login"
                          ? "Welcome back."
                          : "Create your account"}
            </h1>
            {screen === "welcome" && (
              <p>Plan your day and track your habits.</p>
            )}
          </div>
          <div className="scene" />
        </div>
        <div className="access" aria-busy={busy}>
          {(screen === "login" || screen === "signup") && (
            <>
              <button
                type="button"
                className="secondary googleLogin"
                disabled={busy}
                onClick={googleLogin}
              >
                <svg
                  aria-hidden="true"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                >
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.93 3.27-4.77 3.27-8.09Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.05-3.71 1.05-2.86 0-5.29-1.93-6.16-4.53H2.16v2.84A11 11 0 0 0 12 23Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.1a6.61 6.61 0 0 1 0-4.2V7.06H2.16a11 11 0 0 0 0 9.88Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.37c1.62 0 3.07.56 4.21 1.65l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.84 6.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37Z"
                  />
                </svg>
                Continue with Google
              </button>
              <div className="orEmail">
                or {screen === "login" ? "log in" : "sign up"} with email
              </div>
            </>
          )}
          {notice && screen !== "welcome" && (
            <p role="status" className="authNotice">
              {notice}
            </p>
          )}
          {screen === "forgot" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendCode(true);
              }}
            >
              <label>
                Email
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => Email(e.target.value)}
                  placeholder="you@example.com"
                />
              </label>
              <button className="primary" disabled={busy} aria-busy={busy}>
                Send reset code
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => authScreen("login")}
              >
                Back to login
              </button>
            </form>
          ) : screen === "verify" || screen === "reset" ? (
            <form key={screen} onSubmit={confirmCode}>
              <strong className="address">{email}</strong>
              <label>
                Email code
                <input
                  name="code"
                  inputMode="numeric"
                  required
                  autoComplete="one-time-code"
                  pattern="[0-9]{4,10}"
                  maxLength={10}
                  placeholder="Enter code"
                />
              </label>
              {screen === "reset" && (
                <label>
                  New password
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                  />
                </label>
              )}
              <button className="primary" disabled={busy} aria-busy={busy}>
                {screen === "reset" ? "Update password" : "Verify email"}
              </button>
              <button
                type="button"
                disabled={busy || cooldown > 0}
                onClick={() => sendCode(screen === "reset")}
              >
                {cooldown ? "Resend in " + cooldown + "s" : "Resend code"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => authScreen("login")}
              >
                Back to login
              </button>
            </form>
          ) : screen === "welcome" ? (
            <>
              <button
                className="primary"
                onClick={() => {
                  E("");
                  S("signup");
                }}
              >
                Create account <ArrowRight size={20} />
              </button>
              <button
                className="secondary"
                onClick={() => {
                  E("");
                  S("login");
                }}
              >
                Log in
              </button>
              <ApkDownload />
              <button
                onClick={() => {
                  session.current++;
                  const original = sample(today);
                  setSampleSession({ original, day: today });
                  P(original);
                  S("app");
                  nav(0);
                }}
              >
                Explore a sample day <ChevronRight size={16} />
              </button>
            </>
          ) : screen === "name" ? (
            <form
              key="profile-name"
              onSubmit={(e) => {
                e.preventDefault();
                const name = String(
                  new FormData(e.currentTarget).get("name"),
                ).trim();
                if (name) save({ ...plan, name });
              }}
            >
              <label>
                Display name
                <input
                  name="name"
                  autoComplete="nickname"
                  placeholder="Your name"
                  required
                  maxLength={40}
                  pattern=".*\S.*"
                />
              </label>
              <button disabled={busy} className="primary">
                Continue
              </button>
              <button type="button" onClick={logout}>
                Sign out
              </button>
            </form>
          ) : (
            <form key={screen} onSubmit={login}>
              {sampleSession && screen === "signup" && (
                <>
                  <p className="transferHint">
                    We’ll save your tasks, edits and profile settings. Untouched
                    examples stay in the sample.
                  </p>
                  <label>
                    Display name
                    <input
                      name="name"
                      autoComplete="nickname"
                      defaultValue={
                        plan.name === sampleSession.original.name
                          ? ""
                          : plan.name
                      }
                      placeholder="Your name"
                      required
                      maxLength={40}
                      pattern=".*\S.*"
                    />
                  </label>
                </>
              )}
              {demo && screen === "login" && !transfer.current && (
                <p className="transferHint">
                  Logging in opens your existing planner and discards the
                  sample. Sign up to keep your changes in a new account.
                </p>
              )}
              <label>
                Email
                <input
                  type="email"
                  name="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => Email(e.target.value)}
                  placeholder="you@example.com"
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  name="password"
                  required
                  minLength={8}
                  placeholder="At least 8 characters"
                  autoComplete={
                    screen === "login" ? "current-password" : "new-password"
                  }
                />
              </label>
              {screen === "login" && (
                <button
                  className="forgot"
                  type="button"
                  disabled={busy}
                  onClick={() => authScreen("forgot")}
                >
                  Forgot password?
                </button>
              )}
              <small className="remember">
                <LockKeyhole size={14} />
                Stay signed in on this browser until your session expires or you
                log out.
              </small>
              <button disabled={busy} className="primary">
                {busy
                  ? "Connecting…"
                  : screen === "login"
                    ? "Log in"
                    : "Sign up"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  E("");
                  authScreen(demo ? "app" : "welcome");
                }}
              >
                {demo ? "Back to sample" : "Back"}
              </button>
            </form>
          )}
          {alert}
        </div>
      </main>
    );
  const { name, goals } = plan;
  const activeGoals = goals.filter(
    (g) => !g.until && (g.days.length || g.date >= today),
  );
  const selected = tab === 2 ? date : today;
  const list = goals.filter((g) => due(g, selected));
  const count = list.filter((g) => g.done.includes(selected)).length;
  const pct = list.length ? Math.round((count * 100) / list.length) : 0;
  const hour = new Date().getHours();
  const tiles = (
    <div className="tiles">
      {areas.map((a, i) => (
        <button
          key={i}
          onClick={() => {
            nav(1);
            A(i);
          }}
        >
          <Art area={i} />
          {a.label}
        </button>
      ))}
    </div>
  );
  function trash(g: Goal, day?: string) {
    return (
      <button
        type="button"
        className="trash"
        aria-label={"Delete " + g.title}
        disabled={busy}
        onClick={() => {
          editing.current = rev.current;
          G(g);
          setRemovalDay(day);
          open("remove");
        }}
      >
        <Trash2 size={17} />
      </button>
    );
  }
  function remove(g: Goal, day?: string) {
    if (rev.current !== editing.current) {
      E("Your plan changed. Reopen the task before deleting.");
      return;
    }
    save(removeGoal(plan, g.id, day ?? today, !!day), true);
  }
  function row(g: Goal, day: string) {
    const done = g.done.includes(day);
    return (
      <div
        className={
          "task " + (done ? "done " : "") + (g.days.length ? "" : "timed")
        }
        key={g.id}
      >
        <button
          className="check"
          aria-label={(done ? "Undo " : "Complete ") + g.title}
          aria-pressed={done}
          disabled={busy}
          onClick={() =>
            save({
              ...plan,
              goals: goals.map((x) =>
                x.id !== g.id
                  ? x
                  : {
                      ...x,
                      done: done
                        ? x.done.filter((v) => v !== day)
                        : [...x.done, day],
                    },
              ),
            })
          }
        >
          <span>{done && <Check size={16} strokeWidth={3} />}</span>
        </button>
        <button
          className="title"
          onClick={() => (g.until ? open("archived") : edit(g))}
        >
          <span>
            <span className="taskName">{g.title}</span>
            <em>
              <i data-area={g.area} />
              {[
                g.title.toLowerCase() === g.plan.toLowerCase()
                  ? areas[g.area].label
                  : g.plan,
                g.client,
                g.minutes && g.minutes + " min",
              ]
                .filter(Boolean)
                .join(" · ")}
            </em>
          </span>
          {(!g.days.length || g.time) && (
            <small>
              <Clock3 size={14} />
              {day < selected ? label(day) : g.time || "All day"}
            </small>
          )}
        </button>
        {!done && !!g.minutes && (
          <FocusTimer
            key={day + g.id + g.minutes}
            title={g.title}
            minutes={g.minutes}
          />
        )}
        {trash(g, day)}
      </div>
    );
  }

  function checklist(daily: boolean) {
    const items = list
      .filter((g) => !!g.days.length === daily)
      .sort((a, b) =>
        daily
          ? Number(b.plan === "DSA") - Number(a.plan === "DSA")
          : a.time.localeCompare(b.time),
      );

    return (
      <section className="checklist">
        <div className="line">
          <h2>
            {daily ? <Repeat2 size={19} /> : <CalendarClock size={19} />}
            {daily ? "Daily goals" : "Scheduled"}
          </h2>
          <button
            aria-label={daily ? "Add daily goal" : "Add scheduled goal"}
            className="plus"
            onClick={() => add(daily)}
          >
            <Plus />
          </button>
        </div>
        {items.length > 0 && (
          <div className="rows">{items.map((g) => row(g, selected))}</div>
        )}
        {!items.length && (
          <button className="empty" onClick={() => add(daily)}>
            {daily ? "Add a daily goal" : "Schedule a task"}
          </button>
        )}
      </section>
    );
  }
  const month = monthDays(date);
  const stats = month.map((d) => {
    const all = goals.filter((g) => due(g, d) && g.days.length);
    return {
      total: all.length,
      done: all.filter((g) => g.done.includes(d)).length,
    };
  });
  function shift(n: number) {
    const d = asDate(month[0]);
    d.setMonth(d.getMonth() + n);
    D(iso(d));
  }
  const calendar = (
    <section className="surface calendar">
      <div className="line">
        <button aria-label="Previous month" onClick={() => shift(-1)}>
          <ChevronLeft />
        </button>
        <h2>
          {asDate(date).toLocaleDateString("en", {
            month: "long",
            year: "numeric",
          })}
        </h2>
        <button aria-label="Next month" onClick={() => shift(1)}>
          <ChevronRight />
        </button>
      </div>
      <div className="grid">
        {"SMTWTFS".split("").map((d, i) => (
          <small key={i}>{d}</small>
        ))}
        {month.map((d, i) => (
          <button
            key={d}
            aria-label={label(d)}
            aria-pressed={date === d}
            aria-current={d === today ? "date" : undefined}
            style={{
              gridColumnStart: i === 0 ? asDate(d).getDay() + 1 : undefined,
            }}
            className={
              date === d
                ? "chosen"
                : stats[i].total && stats[i].done === stats[i].total
                  ? "complete"
                  : ""
            }
            onClick={() => {
              D(d);
              B(2);
            }}
          >
            {i + 1}
            {goals.some((g) => due(g, d)) && <b />}
          </button>
        ))}
      </div>
    </section>
  );
  const addPanel = (
    <div className="split">
      <button className="primary" onClick={() => add(true)}>
        Daily goal
      </button>
      <button className="secondary" onClick={() => add(false)}>
        Scheduled task
      </button>
    </div>
  );
  const existing = goals.find((g) => g.id === draft?.id);
  return (
    <main
      className={
        "app " + (demo ? "sample " : "") + (tab === 0 ? "home" : "inner")
      }
      data-theme={plan.theme ?? "Horizon"}
    >
      <div className="panel">
        <header className="sky">
          <div className="line">
            <Brand />
            <div className="accountActions">
              {demo && (
                <>
                  <button
                    className="sampleExit"
                    disabled={busy}
                    onClick={exitSample}
                  >
                    <LogOut size={16} />
                    Exit
                  </button>
                  <button
                    className="sampleJoin"
                    disabled={busy}
                    onClick={() => sampleAuth("signup")}
                  >
                    Sign up
                  </button>
                </>
              )}
              <button
                className="avatar"
                aria-label="Profile"
                onClick={() => open("profile")}
              >
                <Avatar {...plan} />
              </button>
            </div>
          </div>
          <h1>
            {tab === 0
              ? "Good " +
                (hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening") +
                ", " +
                name
              : area >= 0
                ? areas[area].title
                : tabs[tab]}
          </h1>
          <div className="date">
            {label(today)}
            {demo ? " · Sample day" : ""}
          </div>
          <div className="scene" aria-hidden />
          {tab === 0 && (
            <button
              className="summary"
              onClick={() => nav(3)}
              aria-label={
                "View progress, " + count + " of " + list.length + " complete"
              }
            >
              <span className="ring">
                <svg viewBox="0 0 64 64" aria-hidden>
                  <circle cx="32" cy="32" r="28" />
                  <circle
                    cx="32"
                    cy="32"
                    r="28"
                    pathLength="100"
                    strokeDasharray="100"
                    strokeDashoffset={100 - pct}
                  />
                </svg>
                {pct}%
              </span>
              <span className="fraction">
                <strong>
                  {list.length
                    ? count + " of " + list.length + " complete"
                    : "Your day is open"}
                </strong>
                {list.length && count === list.length
                  ? "All done for today"
                  : "Today’s progress"}
              </span>
              <ChevronRight size={20} />
            </button>
          )}
        </header>
      </div>
      <article key={tab} data-tab={tab}>
        {alert && !sheet && alert}
        {tab === 0 && (
          <>
            {checklist(true)}
            {checklist(false)}
          </>
        )}
        {tab === 1 &&
          (area < 0 ? (
            <>
              <div className="areas">
                <h2>Choose an area</h2>
                {tiles}
                {addPanel}
              </div>
              <section>
                <h2>All plans</h2>
                {!activeGoals.length && (
                  <p>Add a goal or task to start your plan.</p>
                )}
                {activeGoals.map((g) => (
                  <div className="planRow" key={g.id}>
                    <button className="item" onClick={() => edit(g)}>
                      {g.title}
                      <small>{g.plan}</small>
                    </button>
                    {trash(g)}
                  </div>
                ))}
              </section>
            </>
          ) : (
            <>
              <div className="line">
                <button className="back" onClick={() => A(-1)}>
                  <ChevronLeft size={18} />
                  All areas
                </button>
                <button className="newSection" onClick={() => open("section")}>
                  <Plus size={17} /> New section
                </button>
              </div>
              {sections(plan, area).map((p) => (
                <section className="surface" key={p}>
                  <div className="line">
                    <h2>{p}</h2>
                    <button
                      aria-label={"Add " + p}
                      className="plus"
                      onClick={() =>
                        edit({
                          ...newGoal(area, today, area < 2 || p === "DSA"),
                          plan: p,
                        })
                      }
                    >
                      <Plus />
                    </button>
                  </div>
                  {activeGoals
                    .filter((g) => g.area === area && g.plan === p)
                    .map((g) => (
                      <div className="planRow" key={g.id}>
                        <button className="item" onClick={() => edit(g)}>
                          {g.title}
                          <small>
                            {g.days.length ? "Repeating" : label(g.date)}
                          </small>
                        </button>
                        {trash(g)}
                      </div>
                    ))}
                </section>
              ))}
            </>
          ))}
        {tab === 2 && (
          <>
            {calendar}
            <div className="agenda">
              <div className="line">
                <h2>{label(date)}</h2>
                {date !== today && (
                  <button className="back" onClick={() => D(today)}>
                    Today
                  </button>
                )}
              </div>
              {checklist(true)}
              {checklist(false)}
            </div>
          </>
        )}
        {tab === 3 && (
          <Progress
            goals={goals}
            today={today}
            go={(d) => {
              D(d);
              B(2);
              window.scrollTo(0, 0);
            }}
          />
        )}
      </article>
      {undo && (
        <div className="undo" role="status">
          <CircleCheck size={17} />
          Plan updated{" "}
          <button disabled={busy} onClick={() => save(undo)}>
            Undo
          </button>
          <button aria-label="Dismiss" onClick={() => U(undefined)}>
            <X size={17} />
          </button>
        </div>
      )}
      <nav aria-label="Main" ref={bar}>
        <button
          aria-label={demo ? "Ask KAIRO, sign in required" : "Ask KAIRO"}
          className="ask"
          onClick={() => open(demo ? "locked" : "chat")}
        >
          {demo ? <LockKeyhole size={20} /> : <Sparkles size={23} />}
          <span>Ask Kairo</span>
        </button>
        {[House, Layers, CalendarDays, ChartNoAxesColumn].map((Icon, i) => (
          <button
            key={i}
            aria-current={i === tab ? "page" : undefined}
            onClick={() => nav(i)}
          >
            <Icon
              size={23}
              fill={i === tab && i === 0 ? "currentColor" : "none"}
            />
            {tabs[i]}
          </button>
        ))}
      </nav>
      {sheet && (
        <Sheet key={sheet} close={close}>
          {sheet === "remove" && draft && (
            <>
              <h2>Delete {draft.title}?</h2>
              {draft.days.length ? (
                <>
                  {removalDay && (
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() => remove(draft, removalDay)}
                    >
                      Only {label(removalDay)}
                    </button>
                  )}
                  {!draft.until && (
                    <>
                      <p>
                        Stopping this routine keeps earlier records and removes
                        today and future occurrences.
                      </p>
                      <button
                        className="danger"
                        disabled={busy}
                        onClick={() => remove(draft)}
                      >
                        Stop routine from today
                      </button>
                    </>
                  )}
                </>
              ) : (
                <>
                  <p>This removes the task and its completion record.</p>
                  <button
                    className="danger"
                    disabled={busy}
                    onClick={() => remove(draft)}
                  >
                    Delete task
                  </button>
                </>
              )}
              <button className="secondary" disabled={busy} onClick={close}>
                Cancel
              </button>
            </>
          )}
          {sheet === "archived" && (
            <>
              <h2>Past routine</h2>
              <p>
                This version is archived. Use its checkbox to correct a previous
                completion.
              </p>
            </>
          )}
          {sheet === "profile" && (
            <Profile
              plan={plan}
              live={live}
              demo={demo}
              saving={saving}
              logout={demo ? exitSample : logout}
              busy={busy}
              save={(next) => {
                if (editing.current !== rev.current) {
                  E("Your plan changed. Reopen Profile.");
                  return;
                }
                save(next);
              }}
            />
          )}
          {sheet === "section" && (
            <>
              <h2>New section</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = String(
                    new FormData(e.currentTarget).get("section"),
                  ).trim();
                  if (
                    !name ||
                    sections(plan, area).some(
                      (p) => p.toLowerCase() === name.toLowerCase(),
                    )
                  ) {
                    E("Choose a unique section name.");
                    return;
                  }
                  save({
                    ...plan,
                    sections: [...(plan.sections ?? []), { area, name }],
                  });
                }}
              >
                <label>
                  {areas[area].title}
                  <input
                    name="section"
                    required
                    maxLength={48}
                    placeholder="Section name"
                  />
                </label>
                <button className="primary" disabled={busy} aria-busy={saving}>
                  {saving ? "Creating…" : "Create section"}
                </button>
              </form>
            </>
          )}
          {sheet === "exit" && demo && (
            <>
              <h2>Keep your changes?</h2>
              <p>
                Your sample is temporary. Sign up to save your tasks and
                settings, or exit to discard them.
              </p>
              <button className="primary" onClick={() => sampleAuth("signup")}>
                Sign up and save
              </button>
              <button className="secondary" onClick={close}>
                Keep exploring
              </button>
              <button className="danger" onClick={logout}>
                Exit without saving
              </button>
            </>
          )}
          {sheet === "locked" && (
            <>
              <h2>
                <LockKeyhole size={20} />
                Ask Kairo
              </h2>
              <p>
                Sign up to save your changes and unlock scheduling. Log in to
                open an existing planner.
              </p>
              <button className="primary" onClick={() => sampleAuth("signup")}>
                Sign up and save
              </button>
              <button className="secondary" onClick={() => sampleAuth("login")}>
                Log in
              </button>
            </>
          )}
          {sheet === "chat" && !demo && (
            <Assistant
              plan={plan}
              today={today}
              revision={rev.current}
              busy={busy}
              apply={(p) => save(p, true)}
            />
          )}
          {sheet === "edit" && draft && (
            <>
              <h2>{existing ? "Edit goal" : "New goal"}</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!draft.title.trim()) {
                    E("Enter a goal title.");
                    return;
                  }
                  if (!draft.date) {
                    E("Choose a date before saving.");
                    return;
                  }
                  if (editing.current !== rev.current) {
                    E(
                      "This plan changed in another window. Close and reopen the goal.",
                    );
                    return;
                  }
                  const updated = { ...draft, title: draft.title.trim() };
                  if (existing && !updated.days.length && existing.done.length)
                    updated.done = [updated.date];
                  if (
                    existing &&
                    existing.days.length &&
                    existing.date < today
                  ) {
                    const prior = {
                      ...existing,
                      until: today,
                      done: existing.done.filter((d) => d < today),
                    };
                    const future = {
                      ...updated,
                      id: crypto.randomUUID(),
                      date: today,
                      done: updated.done.filter(
                        (d) =>
                          d >= today &&
                          updated.days.includes(asDate(d).getDay()),
                      ),
                    };
                    save({
                      ...plan,
                      goals: [
                        ...goals.filter((g) => g.id !== existing.id),
                        prior,
                        future,
                      ],
                    });
                  } else
                    save({
                      ...plan,
                      goals: existing
                        ? goals.map((g) => (g.id === draft.id ? updated : g))
                        : [...goals, updated],
                    });
                }}
              >
                <label>
                  Goal
                  <input
                    required
                    maxLength={120}
                    value={draft.title}
                    placeholder="What do you want to do?"
                    onChange={(e) => G({ ...draft, title: e.target.value })}
                  />
                </label>
                {area >= 0 ? (
                  <p className="context">{draft.plan}</p>
                ) : (
                  <label>
                    Section
                    <select
                      value={draft.area + ":" + draft.plan}
                      onChange={(e) => {
                        const a = Number(e.target.value[0]);
                        G({
                          ...draft,
                          area: a,
                          plan: e.target.value.slice(2),
                          client: a === 3 ? draft.client : undefined,
                        });
                      }}
                    >
                      {areas.map((a, i) => (
                        <optgroup key={i} label={a.label}>
                          {sections(plan, i).map((p) => (
                            <option key={p} value={i + ":" + p}>
                              {p}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  Schedule
                  <select
                    disabled={!!existing}
                    value={draft.days.length ? "daily" : "once"}
                    onChange={(e) =>
                      G({
                        ...draft,
                        days: e.target.value === "daily" ? days : [],
                      })
                    }
                  >
                    <option value="daily">Repeating</option>
                    <option value="once">One time</option>
                  </select>
                </label>
                {!!draft.days.length && (
                  <div className="grid weekdays">
                    {days.map((d) => (
                      <button
                        type="button"
                        key={d}
                        aria-label={
                          [
                            "Sunday",
                            "Monday",
                            "Tuesday",
                            "Wednesday",
                            "Thursday",
                            "Friday",
                            "Saturday",
                          ][d]
                        }
                        aria-pressed={draft.days.includes(d)}
                        className={draft.days.includes(d) ? "chosen" : ""}
                        onClick={() =>
                          G({
                            ...draft,
                            days: draft.days.includes(d)
                              ? draft.days.length === 1
                                ? draft.days
                                : draft.days.filter((x) => x !== d)
                              : [...draft.days, d],
                          })
                        }
                      >
                        {"SMTWTFS"[d]}
                      </button>
                    ))}
                  </div>
                )}
                <div className="split">
                  <DateField
                    label={draft.days.length ? "Start date" : "Date"}
                    today={today}
                    disabled={!!existing?.days.length && existing.date < today}
                    value={
                      existing?.days.length && existing.date < today
                        ? today
                        : draft.date
                    }
                    change={(date) => G({ ...draft, date })}
                  />
                  <ClockField
                    value={draft.time}
                    change={(time) => G({ ...draft, time })}
                  />
                </div>
                <div className={draft.area === 3 ? "split" : ""}>
                  <label>
                    Duration (minutes)
                    <input
                      type="number"
                      min={1}
                      max={1440}
                      placeholder="Optional"
                      value={draft.minutes ?? ""}
                      onChange={(e) =>
                        G({
                          ...draft,
                          minutes: e.target.value ? +e.target.value : undefined,
                        })
                      }
                    />
                  </label>
                  {draft.area === 3 && (
                    <label>
                      Client
                      <input
                        maxLength={80}
                        value={draft.client ?? ""}
                        placeholder="Optional"
                        onChange={(e) =>
                          G({ ...draft, client: e.target.value })
                        }
                      />
                    </label>
                  )}
                </div>
                <label>
                  Notes
                  <textarea
                    rows={3}
                    value={draft.notes}
                    maxLength={1200}
                    placeholder={
                      [
                        draft.plan === "Sleep"
                          ? "Bedtime routine or reminders"
                          : "Sets, reps or food quantity",
                        "Duration or routine",
                        "Subject, topic or problem link",
                        "Client, fee or deliverable",
                      ][draft.area]
                    }
                    onChange={(e) => G({ ...draft, notes: e.target.value })}
                  />
                </label>
                {existing && !!draft.days.length && (
                  <small>Routine changes apply from today forward.</small>
                )}
                <button className="primary" disabled={busy} aria-busy={saving}>
                  {saving ? "Saving…" : "Save goal"}
                </button>
                {existing && (
                  <button
                    type="button"
                    className="danger"
                    disabled={busy}
                    onClick={() => {
                      if (editing.current !== rev.current) {
                        E("Close and reopen the goal to see recent changes.");
                        return;
                      }
                      G(existing);
                      setRemovalDay(
                        due(existing, selected) ? selected : undefined,
                      );
                      open("remove");
                    }}
                  >
                    <Trash2 size={18} /> Delete task
                  </button>
                )}
              </form>
            </>
          )}
          {alert}
        </Sheet>
      )}
    </main>
  );
}
