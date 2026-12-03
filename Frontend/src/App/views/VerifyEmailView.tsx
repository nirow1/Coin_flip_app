import { useEffect, useRef, useState } from "react";
import { Lock } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { verifyEmail } from "../../Api/auth";


export default function VerifyEmail() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const token = searchParams.get("token");
    const [error, setError] = useState<string | null>(null);
    const started = useRef(false);

    useEffect(() => {
        if (!token) {
          setError("Missing verification token.");
          return;
        }
        if (started.current) return;
        started.current = true;
        (async () => {
          try {
            await verifyEmail(token);
            navigate("/login?verified=1", { replace: true });
          } catch (err: unknown) {
            const detail = (err as { response?: { data?: { detail?: string } } })
              ?.response?.data?.detail;
            setError(
              typeof detail === "string"
                ? detail
                : "Invalid or expired verification link"
            );
          }
        })();
      }, [token, navigate]);
    
    return (
        <div
          className="size-full flex items-center justify-center"
          style={{ backgroundColor: "#FBF8EB" }}
        >
          <div className="bg-white rounded-2xl shadow-lg w-full max-w-sm p-8 flex flex-col gap-4 items-center text-center">
            <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
              <Lock size={20} className="text-gray-600" />
            </div>
            <h1 className="text-xl font-semibold text-gray-900">
              {error ? "Verification failed" : "Confirming your email…"}
            </h1>
            {error ? (
              <>
                <p className="text-sm text-gray-600">{error}</p>
                <a
                  href="/login"
                  className="text-sm text-gray-900 font-medium hover:underline"
                >
                  Back to sign in
                </a>
              </>
            ) : (
              <p className="text-sm text-gray-500">Please wait a moment.</p>
            )}
          </div>
        </div>
      );
    }