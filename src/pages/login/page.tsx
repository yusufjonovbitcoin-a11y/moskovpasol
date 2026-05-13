import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { setAuthData } from "@/hooks/useAuthStore";

const DEFAULT_PASSWORD = "Amin_12345";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState(DEFAULT_PASSWORD);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [shake, setShake] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    emailRef.current?.focus();
  }, []);

  const fail = (message: string) => {
    setError(message);
    setShake(true);
    setTimeout(() => setShake(false), 500);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!value) {
      fail("Email is required");
      return;
    }

    if (!re.test(value)) {
      fail("Please enter a valid email");
      return;
    }

    setIsSubmitting(true);
    setAuthData({ email: value, password: password || DEFAULT_PASSWORD });
    setTimeout(() => {
      navigate("/captcha");
    }, 650);
  };

  return (
    <div className="min-h-screen bg-white text-[#757575]">
      <header className="border-b border-[#e7e7e7] bg-white">
        <div className="mx-auto flex h-[112px] max-w-[560px] items-center justify-between px-5">
          <div className="text-left font-black leading-none tracking-[-0.08em] text-[#8b8b8b]">
            <div className="text-[34px]">BLS</div>
            <div className="mt-[-3px] text-[9px] tracking-[-0.02em] text-[#b88928]">INTERNATIONAL</div>
          </div>

          <div className="flex items-center gap-6 text-[#191919]">
            <button type="button" className="flex h-10 w-10 items-center justify-center" aria-label="Search">
              <i className="ri-search-line text-[34px] font-light text-[#777]" />
            </button>
            <button type="button" className="flex h-10 w-10 items-center justify-center" aria-label="Menu">
              <i className="ri-menu-line text-[42px] font-light" />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-[34px] leading-none">🇬🇧</span>
              <span className="text-[17px] text-[#5d5d5d]">English</span>
            </div>
            <button type="button" className="flex h-11 w-11 items-center justify-center rounded-full bg-[#d9dcdf]" aria-label="Profile">
              <i className="ri-user-fill text-[38px] text-[#a8aeb3]" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[560px]">
        <section className="px-6 pb-0 pt-28">
          <div
            className={`mx-auto w-full max-w-[466px] rounded-[18px] bg-white px-6 pb-8 pt-7 shadow-[0_0_30px_rgba(196,210,218,0.55)] ${
              shake ? "animate-shake" : ""
            }`}
          >
            <div className="mb-28 flex justify-center">
              <div className="text-center font-black leading-none tracking-[-0.08em] text-[#8b8b8b]">
                <div className="text-[56px]">BLS</div>
                <div className="mt-[-5px] text-[14px] tracking-[-0.03em] text-[#bd8e29]">INTERNATIONAL</div>
              </div>
            </div>

            <form onSubmit={handleSubmit}>
              <label htmlFor="email" className="mb-4 block text-[23px] leading-7 text-[#898989]">
                Email <span className="text-[#b4434b]">*</span>
              </label>
              <input
                ref={emailRef}
                id="email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                className="h-[58px] w-full rounded-[5px] border border-[#c8c8c8] bg-white px-4 text-[20px] text-[#555] outline-none transition-colors focus:border-[#b9902d]"
                autoComplete="email"
              />
              <input type="hidden" name="password" value={password} onChange={(e) => setPassword(e.target.value)} />

              <div className="mt-7 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-[22px] text-[#a68125]">
                <button type="button" className="hover:text-[#bd932e]">
                  Forgot User Id
                </button>
                <button type="button" className="hover:text-[#bd932e]">
                  Forgot password?
                </button>
              </div>

              {error && (
                <div className="mt-5 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[14px] text-red-600">
                  {error}
                </div>
              )}

              <div className="mt-14 flex justify-center">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-[10px] bg-[#c9962d] px-7 py-4 text-[26px] font-bold leading-none text-white shadow-sm transition-colors hover:bg-[#b88a27] disabled:opacity-70"
                >
                  {isSubmitting ? "Verify..." : "Verify"}
                </button>
              </div>
            </form>

            <p className="mt-12 text-center text-[24px] leading-[1.45] text-[#8a8a8a]">
              Not registered yet?{" "}
              <button type="button" className="text-[#a68125] hover:text-[#bd932e]">
                Create an
                <br />
                account
              </button>
            </p>
          </div>
        </section>

        <section className="mt-0 bg-[#07060d] px-6 pb-16 pt-20">
          <div className="font-black leading-none tracking-[-0.08em] text-[#8b8b8b]">
            <div className="text-[52px]">BLS</div>
            <div className="mt-[-5px] text-[13px] tracking-[-0.03em] text-[#bd8e29]">INTERNATIONAL</div>
          </div>
          <h1 className="mt-10 text-[35px] font-extrabold leading-tight text-[#c9962d]">BLS International</h1>
        </section>
      </main>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-10px); }
          40% { transform: translateX(10px); }
          60% { transform: translateX(-6px); }
          80% { transform: translateX(6px); }
        }

        .animate-shake {
          animation: shake 0.5s ease-in-out;
        }
      `}</style>
    </div>
  );
}
