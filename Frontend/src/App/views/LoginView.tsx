import { useContext, useState, useEffect} from "react";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AuthContext } from "../../Context/AuthContext";
import { resendVerification } from "../../Api/auth";


export default function Login() {
  const auth = useContext(AuthContext);
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [searchParams] = useSearchParams();
  const justRegistered = searchParams.get("registered") === "1";
  const justVerified = searchParams.get("verified") === "1";

  // Email verification
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendLoading, setResendLoading] = useState(false);


  useEffect(() => {
    if (auth?.user) {
      navigate("/app");
    }
  }, [auth?.user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (auth?.isLoading) return;
    setError(null);
    setNeedsVerification(false);
    setResendMessage(null);
    const result = await auth?.login(email, password);
    if (!result || result.ok) return;
    setError(result.error);
    if (result.status === 403) {
      setNeedsVerification(true);
    }
  };

  const handleResend = async () => {
    if (!email || resendLoading) return;
    setResendLoading(true);
    setResendMessage(null);
    try {
      await resendVerification(email);
      setResendMessage("If an account exists for that email, a new confirmation link was sent.");
    } catch {
      setResendMessage("Could not resend right now. Try again in a minute.");
    } finally {
      setResendLoading(false);
    }
  };

  if (auth?.isInitializing) return null;

  return (
    <div
      className="size-full flex items-center justify-center"
      style={{ backgroundColor: "#FBF8EB" }}
    >
      <div className="bg-white rounded-2xl shadow-lg w-full max-w-sm p-8 flex flex-col gap-6">
        {/* Header */}
        <div className="flex flex-col items-center gap-1">
          <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center mb-1">
            <Lock size={20} className="text-gray-600" />
          </div>
          <h1 className="text-xl font-semibold text-gray-900">Welcome back</h1>
          <p className="text-sm text-gray-500">Sign in to your account</p>
          {justRegistered && (
            <p className="mt-2 text-sm text-center text-gray-700">
              Check your email to confirm your account before signing in.
            </p>
          )}
          {justVerified && (
            <p className="mt-2 text-sm text-center text-gray-700">
              Email confirmed. You can sign in now.
            </p>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Email */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-sm font-medium text-gray-700">
              Email
            </label>
            <div className="relative">
              <Mail
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
              />
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent transition placeholder:text-gray-400 text-gray-900"
              />
            </div>
          </div>

          {/* Password */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="text-sm font-medium text-gray-700">
                Password
              </label>
              <a
                href="#"
                className="text-xs text-gray-500 hover:text-gray-900 transition"
              >
                Forgot password?
              </a>
            </div>
            <div className="relative">
              <Lock
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
              />
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-10 py-2.5 text-sm border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent transition placeholder:text-gray-400 text-gray-900"
              />

              {error && (
                <p className="text-sm text-red-600 text-center">{error}</p>
              )}

              {needsVerification && (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendLoading || !email}
                  className="w-full py-2 text-sm font-medium text-gray-900 underline disabled:opacity-60"
                >
                  {resendLoading ? "Sending…" : "Resend confirmation email"}
                </button>
              )}

              {resendMessage && (
                <p className="text-sm text-gray-600 text-center">{resendMessage}</p>
              )}

              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={auth?.isLoading}
            className="mt-1 w-full py-2.5 rounded-lg bg-gray-900 text-white text-sm font-medium hover:bg-gray-700 active:bg-gray-800 transition disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {auth?.isLoading ? "Signing in…" : "Sign in"}
          </button>
        </form>

        {/* Divider */}
        <div className="flex items-center gap-3">
          <div className="flex-1 h-px bg-gray-100" />
          <span className="text-xs text-gray-400">or</span>
          <div className="flex-1 h-px bg-gray-100" />
        </div>

        {/* Sign up */}
        <p className="text-center text-sm text-gray-500">
          Don't have an account?{" "}
          <a href="/register" className="text-gray-900 font-medium hover:underline">
            Sign up
          </a>
        </p>
      </div>
    </div>
  );
}