"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LockKeyhole, User } from "lucide-react";
import { loginRequest, setToken, setUsuario } from "@/lib/api";
import IlustracionLogin from "@/components/IlustracionLogin";
import PantallaCarga, {
  CLAVE_RECIEN_INGRESO,
} from "@/components/PantallaCarga";

const WHATSAPP_SISTEMAS = "51922386045";
const MSG_RECUPERAR =
  "Hola, necesito recuperar mi contraseña del sistema BoletasGP. ¿Me pueden ayudar?";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [ver, setVer] = useState(false);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const [entrando, setEntrando] = useState(false);

  useEffect(() => {
    const aplicar = () => {
      document.title = "Iniciar sesión · Boletas RRHH";
    };
    aplicar();
    const id1 = setTimeout(aplicar, 100);
    const id2 = setTimeout(aplicar, 500);
    return () => {
      clearTimeout(id1);
      clearTimeout(id2);
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setCargando(true);
    try {
      const res = await loginRequest(username, password);
      setToken(res.access_token);
      setUsuario(res.usuario);
      // La pantalla de carga sigue en el panel hasta que Inicio trae sus datos.
      sessionStorage.setItem(CLAVE_RECIEN_INGRESO, "1");
      setEntrando(true);
      router.replace("/panel");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCargando(false);
    }
  };

  return (
    <>
      {entrando && <PantallaCarga />}
      <main className="login-fondo relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-8">
        <div className="login-tarjeta relative grid w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-2xl shadow-indigo-900/10 lg:grid-cols-[minmax(0,420px)_1fr]">
          {/* Formulario */}
          <section className="flex flex-col justify-center px-7 py-10 sm:px-10">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo_gp_icono.png"
                alt="Grupo Pecuario"
                className="h-12 w-12 object-contain"
              />
              <div className="leading-tight">
                <p className="text-base font-bold text-gray-900">
                  Boletas RRHH
                </p>
                <p className="text-xs text-gray-500">Grupo Pecuario</p>
              </div>
            </div>

            <h1 className="mt-8 text-3xl font-bold tracking-tight text-gray-900">
              Iniciar sesión
            </h1>
            <p className="mt-1.5 text-sm text-gray-500">
              Portal de Recursos Humanos para boletas de pago y gratificaciones.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-5 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={submit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="usuario"
                  className="block text-sm font-medium text-gray-700"
                >
                  Usuario
                </label>
                <div className="relative mt-1.5">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="usuario"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    placeholder="Tu usuario"
                    required
                    className="w-full rounded-xl border border-gray-300 py-2.5 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="clave"
                  className="block text-sm font-medium text-gray-700"
                >
                  Contraseña
                </label>
                <div className="relative mt-1.5">
                  <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="clave"
                    type={ver ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    placeholder="Tu contraseña"
                    required
                    className="w-full rounded-xl border border-gray-300 py-2.5 pl-9 pr-10 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                  <button
                    type="button"
                    onClick={() => setVer((v) => !v)}
                    aria-label={ver ? "Ocultar contraseña" : "Ver contraseña"}
                    title={ver ? "Ocultar contraseña" : "Ver contraseña"}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-500 hover:text-gray-700"
                  >
                    {ver ? (
                      <EyeOff className="h-5 w-5" />
                    ) : (
                      <Eye className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </div>
              <div className="flex justify-end">
                <a
                  href={`https://wa.me/${WHATSAPP_SISTEMAS}?text=${encodeURIComponent(MSG_RECUPERAR)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-blue-600 hover:text-blue-800 hover:underline"
                >
                  ¿Olvidaste tu contraseña?
                </a>
              </div>
              <button
                type="submit"
                disabled={cargando}
                className="w-full rounded-xl bg-gray-900 px-4 py-2.5 font-semibold text-white shadow-lg shadow-gray-900/20 transition-colors hover:bg-black disabled:opacity-50"
              >
                {cargando ? "Ingresando…" : "Ingresar"}
              </button>
            </form>

            <p className="mt-8 text-xs text-gray-400">
              © {new Date().getFullYear()} Grupo Pecuario S.A.C. · Creado por
              Sistemas
            </p>
          </section>

          {/* Ilustración (oculta en pantallas pequeñas) */}
          <section className="relative hidden items-center justify-center bg-slate-50 p-8 lg:flex">
            <IlustracionLogin className="w-full max-w-xl" />
            <p className="absolute bottom-6 left-0 right-0 text-center text-sm font-medium text-slate-500">
              Recibe, revisa y firma tus boletas desde cualquier lugar.
            </p>
          </section>
        </div>
      </main>
    </>
  );
}
