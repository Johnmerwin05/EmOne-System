import InputError from "@/Components/InputError";
import { Button } from "@/Components/ui/button";
import { Head, Link, useForm } from "@inertiajs/react";
import {
    Eye,
    LockKeyhole,
    ShieldCheck,
    Sparkles,
    UserCircle2,
} from "lucide-react";
import { FormEventHandler } from "react";

export default function Login({
    status,
    canResetPassword,
}: {
    status?: string;
    canResetPassword: boolean;
}) {
    const { data, setData, post, processing, errors, reset } = useForm({
        login: "",
        password: "",
        remember: false,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        post(route("login"), {
            onFinish: () => reset("password"),
        });
    };

    const inputClassName =
        "h-12 w-full rounded-xl border border-slate-200/70 bg-white/90 pl-10 pr-4 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-400/50 focus:ring-2 focus:ring-emerald-400/20 dark:border-white/10 dark:bg-white/5 dark:text-white dark:placeholder:text-slate-500";

    return (
        <>
            <Head title="Log in" />

            <div className="app-theme-shell">
                <div className="app-theme-glow" />
                <div className="app-theme-grid" />

                <div className="relative flex items-center min-h-screen px-4 py-8 mx-auto max-w-7xl sm:px-6 lg:px-8">
                    <div className="grid w-full overflow-hidden rounded-3xl border border-slate-200/70 bg-white/80 shadow-2xl shadow-slate-300/20 backdrop-blur-xl dark:border-white/10 dark:bg-white/5 dark:shadow-black/20 lg:grid-cols-[1.1fr_0.9fr]">
                        <section className="hidden flex-col justify-between border-b border-slate-200/70 p-10 dark:border-white/10 lg:flex lg:border-r lg:border-b-0">
                            <div>
                                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-4 py-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-200">
                                    <Sparkles className="w-4 h-4" />
                                    Modern workspace access
                                </div>

                                <div className="max-w-xl mt-8">
                                    <h1 className="text-4xl font-semibold tracking-tight text-foreground xl:text-5xl">
                                        Welcome back to EmOne System
                                    </h1>
                                    <p className="mt-4 text-base leading-7 text-slate-600 dark:text-slate-300 xl:text-lg">
                                        Sign in to manage operations, monitor
                                        activity, and keep your workflow moving
                                        with a cleaner, faster experience.
                                    </p>
                                </div>
                            </div>

                            <div className="grid gap-4 xl:grid-cols-3">
                                <div className="rounded-2xl border border-slate-200/70 bg-white/80 p-5 dark:border-white/10 dark:bg-white/5">
                                    <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-300" />
                                    <p className="mt-3 text-sm font-medium text-foreground">
                                        Secure access
                                    </p>
                                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                                        Protected sign-in for your team and
                                        business data.
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-slate-200/70 bg-white/80 p-5 dark:border-white/10 dark:bg-white/5">
                                    <UserCircle2 className="w-5 h-5 text-sky-600 dark:text-sky-300" />
                                    <p className="mt-3 text-sm font-medium text-foreground">
                                        Unified login
                                    </p>
                                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                                        Use your email or username for faster
                                        access.
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-slate-200/70 bg-white/80 p-5 dark:border-white/10 dark:bg-white/5">
                                    <Eye className="w-5 h-5 text-violet-600 dark:text-violet-300" />
                                    <p className="mt-3 text-sm font-medium text-foreground">
                                        Clear interface
                                    </p>
                                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                                        Focused layout designed for speed and
                                        clarity.
                                    </p>
                                </div>
                            </div>
                        </section>

                        <section className="flex items-center justify-center p-6 sm:p-10 lg:p-12">
                            <div className="w-full max-w-md">
                                <div className="mb-8 lg:hidden">
                                    <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs font-medium uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-200">
                                        <Sparkles className="h-3.5 w-3.5" />
                                        EmOne System
                                    </div>
                                </div>

                                <div className="rounded-3xl border border-slate-200/70 bg-white/95 p-6 shadow-2xl shadow-slate-300/20 backdrop-blur dark:border-white/10 dark:bg-slate-900/70 dark:shadow-black/20 sm:p-8">
                                    <div>
                                        <p className="text-sm font-medium uppercase tracking-[0.25em] text-emerald-600 dark:text-emerald-300">
                                            Welcome back
                                        </p>
                                        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
                                            Sign in to your account
                                        </h2>
                                        <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                                            Access your dashboard with your
                                            email or username and password.
                                        </p>
                                    </div>

                                    {status && (
                                        <div className="mt-6 rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200">
                                            {status}
                                        </div>
                                    )}

                                    <form
                                        onSubmit={submit}
                                        className="mt-8 space-y-5"
                                    >
                                        <div className="space-y-2">
                                            <label
                                                htmlFor="login"
                                                className="text-sm font-medium text-slate-700 dark:text-slate-200"
                                            >
                                                Email or Username
                                            </label>
                                            <div className="relative">
                                                <UserCircle2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 pointer-events-none text-slate-400 dark:text-slate-500" />
                                                <input
                                                    id="login"
                                                    type="text"
                                                    name="login"
                                                    value={data.login}
                                                    autoComplete="username"
                                                    autoFocus
                                                    onChange={(e) =>
                                                        setData(
                                                            "login",
                                                            e.target.value,
                                                        )
                                                    }
                                                    className={inputClassName}
                                                    placeholder="Enter your email or username"
                                                />
                                            </div>
                                            <InputError
                                                message={errors.login}
                                                className="mt-2"
                                            />
                                        </div>

                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between gap-4">
                                                <label
                                                    htmlFor="password"
                                                    className="text-sm font-medium text-slate-700 dark:text-slate-200"
                                                >
                                                    Password
                                                </label>
                                                {canResetPassword && (
                                                    <Link
                                                        href={route(
                                                            "password.request",
                                                        )}
                                                        className="text-sm font-medium text-emerald-600 transition hover:text-emerald-700 dark:text-emerald-300 dark:hover:text-emerald-200"
                                                    >
                                                        Forgot password?
                                                    </Link>
                                                )}
                                            </div>
                                            <div className="relative">
                                                <LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 pointer-events-none text-slate-400 dark:text-slate-500" />
                                                <input
                                                    id="password"
                                                    type="password"
                                                    name="password"
                                                    value={data.password}
                                                    autoComplete="current-password"
                                                    onChange={(e) =>
                                                        setData(
                                                            "password",
                                                            e.target.value,
                                                        )
                                                    }
                                                    className={inputClassName}
                                                    placeholder="Enter your password"
                                                />
                                            </div>
                                            <InputError
                                                message={errors.password}
                                                className="mt-2"
                                            />
                                        </div>

                                        <label className="flex items-center gap-3 rounded-xl border border-slate-200/70 bg-white/80 px-4 py-3 text-sm text-slate-700 transition hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10">
                                            <input
                                                type="checkbox"
                                                name="remember"
                                                checked={data.remember}
                                                onChange={(e) =>
                                                    setData(
                                                        "remember",
                                                        e.target.checked,
                                                    )
                                                }
                                                className="h-4 w-4 rounded border-slate-300 bg-transparent text-emerald-500 focus:ring-emerald-400 dark:border-white/20"
                                            />
                                            Keep me signed in on this device
                                        </label>

                                        <Button
                                            type="submit"
                                            disabled={processing}
                                            className="w-full h-12 text-base font-semibold text-white rounded-xl bg-emerald-500 hover:bg-emerald-400"
                                        >
                                            {processing
                                                ? "Signing in..."
                                                : "Sign in"}
                                        </Button>
                                    </form>
                                </div>
                            </div>
                        </section>
                    </div>
                </div>
            </div>
        </>
    );
}
