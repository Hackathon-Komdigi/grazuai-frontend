import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import { z } from "zod";
import { Brand } from "@/components/grazu/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { grazuApiConfigured, grazuRequest, signInGrazu, type GrazuSession } from "@/lib/grazu-api";
import { safeAuthReturn } from "@/lib/auth-return";
import { consumeOrganizationInvitationReturn } from "@/lib/invitation-continuation";
import { useQueryClient } from "@tanstack/react-query";
import governance from "@/assets/auth-governance.png";

const emailSchema = z.string().trim().email("Masukkan alamat email yang valid.").max(255);
const formSchema = z.object({
  email: emailSchema,
  password: z.string().min(12, "Kata sandi minimal 12 karakter.").max(128),
  name: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter.")
    .max(100, "Nama maksimal 100 karakter."),
});

export function AuthPage({ mode, returnTo }: { mode: "signin" | "signup"; returnTo?: string }) {
  const queryClient = useQueryClient();
  const [signingIn, setSigningIn] = useState(false);
  const signup = mode === "signup";
  const [visible, setVisible] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [completed, setCompleted] = useState(false);
  const [countdown, setCountdown] = useState(10);
  const submitLock = useRef(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!signup || !completed) return;
    if (countdown === 0) {
      void navigate({
        href: returnTo ? `/signin?${new URLSearchParams({ returnTo })}` : "/signin",
      });
      return;
    }
    const timer = window.setTimeout(() => setCountdown((current) => current - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [signup, completed, countdown, navigate, returnTo]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (completed || submitLock.current) return;
    const values = new FormData(event.currentTarget);
    const email = String(values.get("email") ?? "");
    const result = forgot
      ? z.object({ email: emailSchema }).safeParse({ email })
      : formSchema
          .extend({
            password: signup
              ? formSchema.shape.password
              : z.string().min(1, "Masukkan kata sandi.").max(128),
          })
          .safeParse({
            email,
            password: values.get("password"),
            name: signup ? values.get("name") : "Demo",
          });
    if (!result.success) {
      setErrors(
        Object.fromEntries(
          result.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
        ),
      );
      setMessage("");
      return;
    }
    if (signup && values.get("confirmPassword") !== values.get("password")) {
      setErrors({ confirmPassword: "Konfirmasi kata sandi tidak cocok." });
      return;
    }
    setErrors({});
    if (!signup && !forgot && grazuApiConfigured) {
      submitLock.current = true;
      setSigningIn(true);
      try {
        await signInGrazu(email, String(values.get("password") ?? ""));
        queryClient.clear();
        await queryClient.fetchQuery({
          queryKey: ["grazu-session"],
          queryFn: () => grazuRequest<GrazuSession>("/me", { signal: AbortSignal.timeout(12_000) }),
          retry: false,
        });
        await navigate({
          href: returnTo
            ? safeAuthReturn(returnTo)
            : (consumeOrganizationInvitationReturn() ?? safeAuthReturn(undefined)),
        });
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Gagal masuk.");
      } finally {
        submitLock.current = false;
        setSigningIn(false);
      }
      return;
    }
    if (signup && !forgot) {
      submitLock.current = true;
      setSigningIn(true);
      try {
        await grazuRequest("/auth/signup", {
          method: "POST",
          body: JSON.stringify({
            name: String(values.get("name") ?? ""),
            email,
            password: String(values.get("password") ?? ""),
          }),
        });
        setCompleted(true);
        setCountdown(10);
        setMessage("");
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Pendaftaran gagal.");
      } finally {
        submitLock.current = false;
        setSigningIn(false);
      }
      return;
    }
    setMessage(
      "Pemulihan lewat email belum tersedia. Hubungi pengelola untuk reset kata sandi akun Anda.",
    );
  }

  const fieldClass = "h-12 border-input bg-card px-4 shadow-none";
  function error(field: string) {
    return errors[field] ? (
      <p id={`${field}-error`} className="mt-1.5 text-xs text-destructive">
        {errors[field]}
      </p>
    ) : null;
  }

  return (
    <main className="min-h-screen bg-card text-foreground lg:h-dvh lg:min-h-[680px]">
      <div className="mx-auto grid min-h-screen max-w-[1440px] lg:h-full lg:min-h-0 lg:grid-cols-2">
        <section className="flex min-h-0 flex-col px-6 py-6 sm:px-12 lg:px-12 lg:py-6 xl:px-16">
          <div className="flex items-center justify-between gap-4">
            <Brand />
            <Link
              to="/"
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary"
            >
              <ArrowLeft className="size-3.5" />
              Beranda
            </Link>
          </div>
          <div className="mx-auto my-auto w-full max-w-[420px] py-8 lg:py-4">
            <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">
              {completed
                ? "Pendaftaran Berhasil"
                : forgot
                  ? "Lupa kata sandi?"
                  : signup
                    ? "Buat akun Anda"
                    : "Selamat datang kembali!"}
            </h1>
            <p className="mb-5 mt-2 text-sm leading-6 text-muted-foreground">
              {completed
                ? "Akun Anda berhasil dibuat. Silakan masuk menggunakan email dan kata sandi yang baru didaftarkan."
                : forgot
                  ? "Masukkan email untuk permintaan reset kata sandi."
                  : signup
                    ? "Mulai langkah menuju tata kelola AI yang bertanggung jawab."
                    : "Masuk ke ruang kerja tata kelola AI Anda."}
            </p>
            {completed ? (
              <div
                role="status"
                className="space-y-4 border-l-2 border-primary bg-accent p-4 text-sm text-accent-foreground"
              >
                <p>Anda akan diarahkan ke halaman masuk dalam {countdown} detik.</p>
                <Button
                  type="button"
                  onClick={() =>
                    void navigate({
                      href: returnTo ? `/signin?${new URLSearchParams({ returnTo })}` : "/signin",
                    })
                  }
                >
                  Masuk Sekarang
                </Button>
              </div>
            ) : (
              <form
                method="post"
                onSubmit={(event) => void submit(event)}
                noValidate
                className="space-y-4"
              >
                {signup && !forgot && (
                  <div>
                    <label htmlFor="name" className="mb-2 block text-sm font-medium">
                      Nama lengkap
                    </label>
                    <Input
                      id="name"
                      name="name"
                      autoComplete="name"
                      maxLength={100}
                      placeholder="Masukkan nama lengkap"
                      className={fieldClass}
                      aria-invalid={Boolean(errors["name"])}
                      aria-describedby={errors["name"] ? "name-error" : undefined}
                    />
                    {error("name")}
                  </div>
                )}
                <div>
                  <label htmlFor="email" className="mb-2 block text-sm font-medium">
                    Email
                  </label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    maxLength={255}
                    placeholder="nama@organisasi.id"
                    className={fieldClass}
                    aria-invalid={Boolean(errors["email"])}
                    aria-describedby={errors["email"] ? "email-error" : undefined}
                  />
                  {error("email")}
                </div>
                {!forgot && (
                  <div>
                    <label htmlFor="password" className="mb-2 block text-sm font-medium">
                      Kata sandi
                    </label>
                    <div className="relative">
                      <Input
                        id="password"
                        name="password"
                        type={visible ? "text" : "password"}
                        autoComplete={signup ? "new-password" : "current-password"}
                        maxLength={128}
                        placeholder={signup ? "Minimal 12 karakter" : "Masukkan kata sandi"}
                        className={`${fieldClass} pr-12`}
                        aria-invalid={Boolean(errors["password"])}
                        aria-describedby={errors["password"] ? "password-error" : undefined}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                        aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                        onClick={() => setVisible(!visible)}
                        className="absolute right-1.5 top-1.5 text-muted-foreground"
                      >
                        {visible ? <EyeOff /> : <Eye />}
                      </Button>
                    </div>
                    {error("password")}
                  </div>
                )}
                {signup && !forgot && (
                  <div>
                    <label htmlFor="confirmPassword" className="mb-2 block text-sm font-medium">
                      Konfirmasi kata sandi
                    </label>
                    <Input
                      id="confirmPassword"
                      name="confirmPassword"
                      type={visible ? "text" : "password"}
                      autoComplete="new-password"
                      maxLength={128}
                      placeholder="Ulangi kata sandi"
                      className={fieldClass}
                      aria-invalid={Boolean(errors["confirmPassword"])}
                      aria-describedby={
                        errors["confirmPassword"] ? "confirmPassword-error" : undefined
                      }
                    />
                    {error("confirmPassword")}
                  </div>
                )}
                {!signup && !forgot && (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="link"
                      className="h-auto p-0 text-xs"
                      onClick={() => {
                        setForgot(true);
                        setMessage("");
                        setErrors({});
                        setCompleted(false);
                      }}
                    >
                      Lupa kata sandi?
                    </Button>
                  </div>
                )}
                <Button type="submit" disabled={signingIn} className="h-12 w-full shadow-none">
                  {signingIn
                    ? "Memproses…"
                    : forgot
                      ? "Bantuan pemulihan akun"
                      : signup
                        ? "Daftar"
                        : "Masuk"}
                  <ArrowRight />
                </Button>
              </form>
            )}
            {!completed &&
              (forgot ? (
                <Button
                  variant="link"
                  className="mt-5 h-auto p-0"
                  onClick={() => {
                    setForgot(false);
                    setMessage("");
                    setErrors({});
                  }}
                >
                  Kembali ke halaman masuk
                </Button>
              ) : (
                <>
                  <p className="mt-6 text-center text-sm text-muted-foreground">
                    {signup ? "Sudah punya akun?" : "Belum punya akun?"}{" "}
                    <Link
                      to={signup ? "/signin" : "/signup"}
                      search={returnTo ? { returnTo } : {}}
                      className="font-medium text-primary hover:underline"
                    >
                      {signup ? "Masuk" : "Daftar sekarang"}
                    </Link>
                  </p>
                </>
              ))}
            {!completed && message && (
              <div
                role="status"
                className="mt-6 border-l-2 border-primary bg-accent p-4 text-sm leading-6 text-accent-foreground"
              >
                <p>{message}</p>
              </div>
            )}
            <p className="mt-4 text-center text-xs leading-5 text-muted-foreground">
              {!signup && grazuApiConfigured
                ? "Masuk menggunakan akun GRAZU-AI."
                : "Pendaftaran akun Perwakilan Organisasi. Keanggotaan ditetapkan pengelola; tidak dapat bergabung ke organisasi lain secara otomatis."}
            </p>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">© 2026 GRAZU-AI</p>
        </section>
        <aside
          className="hidden min-h-0 p-4 lg:flex"
          aria-label="Tata kelola AI yang bertanggung jawab"
        >
          <div className="flex min-h-0 w-full flex-col items-center justify-center rounded-lg bg-accent px-8 py-6">
            <p className="text-xs font-semibold text-primary">
              TRANSPARAN · AMAN · BERTANGGUNG JAWAB
            </p>
            <img
              src={governance}
              alt="Tim profesional meninjau checklist keamanan dan tata kelola AI"
              width={1024}
              height={1024}
              className="my-5 max-h-[42dvh] w-full max-w-[440px] rounded-lg object-contain"
            />
            <div className="max-w-sm text-center">
              <h2 className="text-2xl font-semibold leading-snug">
                Kepercayaan dimulai dari tata kelola yang baik.
              </h2>
              <p className="mt-4 text-sm leading-6 text-muted-foreground">
                Bersama membangun ekosistem kecerdasan artifisial Indonesia yang tepercaya dan
                berkelanjutan.
              </p>
            </div>
            <div className="mt-5 h-1 w-8 rounded-full bg-primary" aria-hidden="true" />
          </div>
        </aside>
      </div>
    </main>
  );
}
