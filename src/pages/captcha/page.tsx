import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAuthData, setAuthData } from "@/hooks/useAuthStore";

type CaptchaTile = {
  id: string;
  value: string;
  bg: string;
  ink: string;
  accent?: string;
  rotate: number;
  skew: number;
  scale: number;
  x: number;
  y: number;
  underline?: boolean;
};

const TARGET_OPTIONS = ["725", "822", "731", "468", "504", "453"];
const DECOY_OPTIONS = ["112", "328", "924", "957", "607", "785", "468", "731", "453", "199", "504"];
const TILE_BACKGROUNDS = [
  "linear-gradient(145deg, #e9fbff, #d8fbf2)",
  "linear-gradient(145deg, #f8b8ea, #f7d4f3)",
  "linear-gradient(145deg, #bff3ee, #a7e6de)",
  "linear-gradient(145deg, #d5aae9, #be8fdd)",
  "linear-gradient(145deg, #bfc4bd, #a9aea8)",
  "linear-gradient(145deg, #f6edf8, #e6dfea)",
  "linear-gradient(145deg, #eef1f7, #e4e9f2)",
  "linear-gradient(145deg, #f0a5bd, #dda1b6)",
  "linear-gradient(145deg, #edf9f9, #e7f1ee)",
];
const INK_COLORS = ["#078a8a", "#3dbd3f", "#d2173f", "#7a44c5", "#7ba532", "#d1c46e", "#2a77a4"];

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function shuffle<T>(items: T[]): T[] {
  return [...items].sort(() => Math.random() - 0.5);
}

function buildCaptcha() {
  const target = pickRandom(TARGET_OPTIONS);
  const targetCount = Math.random() > 0.45 ? 3 : 2;
  const decoys = shuffle(DECOY_OPTIONS.filter((value) => value !== target)).slice(0, 9 - targetCount);
  const values = shuffle([...Array(targetCount).fill(target), ...decoys]);

  return {
    target,
    tiles: values.map((value, index): CaptchaTile => ({
      id: `${Date.now()}-${index}-${value}`,
      value,
      bg: TILE_BACKGROUNDS[index % TILE_BACKGROUNDS.length],
      ink: pickRandom(INK_COLORS),
      accent: pickRandom(INK_COLORS),
      rotate: Math.random() * 10 - 5,
      skew: Math.random() * 8 - 4,
      scale: 0.92 + Math.random() * 0.18,
      x: Math.random() * 10 - 5,
      y: Math.random() * 8 - 4,
      underline: Math.random() > 0.62,
    })),
  };
}

export default function Captcha() {
  const navigate = useNavigate();
  const savedAuth = useMemo(() => getAuthData(), []);
  const [{ target, tiles }, setCaptcha] = useState(() => buildCaptcha());
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [shake, setShake] = useState(false);

  const correctIds = useMemo(
    () => tiles.filter((tile) => tile.value === target).map((tile) => tile.id).sort(),
    [target, tiles]
  );

  const reloadCaptcha = useCallback(() => {
    setCaptcha(buildCaptcha());
    setSelectedIds([]);
    setError("");
    setIsVerifying(false);
  }, []);

  useEffect(() => {
    localStorage.setItem("current_captcha_target", target);
  }, [target]);

  const toggleTile = (id: string) => {
    setError("");
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  };

  const fail = (message: string) => {
    setError(message);
    setShake(true);
    setTimeout(() => setShake(false), 500);
  };

  const handleVerify = () => {
    if (selectedIds.length === 0) {
      fail("Please select at least one box");
      return;
    }

    if (!password) {
      fail("Password is required");
      return;
    }

    const selected = [...selectedIds].sort();
    const isCorrect = selected.length === correctIds.length && selected.every((id, index) => id === correctIds[index]);

    if (!isCorrect) {
      fail("Incorrect selection. Please try again.");
      setTimeout(reloadCaptcha, 450);
      return;
    }

    setIsVerifying(true);
    setAuthData({ captchaCode: target, password });
    setTimeout(() => {
      navigate("/identity");
    }, 550);
  };

  return (
    <div className="min-h-screen bg-white text-[#252525]">
      <main className={`mx-auto w-full max-w-[560px] px-5 pb-14 pt-12 page-enter ${shake ? "animate-shake" : ""}`}>
        <div className="mb-7 flex justify-center">
          <div className="text-center font-black leading-none tracking-[-0.08em] text-[#8b8b8b]">
            <div className="text-[42px]">BLS</div>
            <div className="mt-[-4px] text-[11px] tracking-[-0.03em] text-[#bd8e29]">INTERNATIONAL</div>
          </div>
        </div>

        <div className="rounded-[8px] border border-[#eee8dc] bg-[#fbf7ef] p-3 shadow-sm">
          <p className="py-7 text-center text-[24px] leading-8 text-[#252525]">
            Please select all boxes with number {target}
          </p>

          <div className="grid grid-cols-3 gap-[16px]">
            {tiles.map((tile) => {
              const isSelected = selectedIds.includes(tile.id);

              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => toggleTile(tile.id)}
                  aria-pressed={isSelected}
                  className={`captcha-tile relative aspect-square overflow-hidden rounded-[5px] border-[5px] transition-colors duration-150 ${
                    isSelected ? "border-[#008f08]" : "border-[#aeb4b4]"
                  }`}
                  style={{ background: tile.bg }}
                >
                  <span
                    className="captcha-number"
                    style={{
                      color: tile.ink,
                      transform: `translate(${tile.x}px, ${tile.y}px) rotate(${tile.rotate}deg) skew(${tile.skew}deg) scale(${tile.scale})`,
                    }}
                  >
                    {tile.value}
                  </span>
                  {tile.underline && (
                    <span
                      className="absolute left-[26%] right-[22%] top-[55%] h-[2px] opacity-80"
                      style={{ background: tile.accent }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between px-12 py-8">
          <button
            type="button"
            onClick={() => {
              setSelectedIds([]);
              setError("");
            }}
            className="text-[24px] text-[#1c82bd] transition-colors hover:text-[#0f6ea3]"
          >
            Clear Selection
          </button>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="text-[24px] text-[#1c82bd] transition-colors hover:text-[#0f6ea3]"
          >
            Goto Login Page
          </button>
        </div>

        <div className="text-center text-[22px] leading-8">
          <p>
            Email: <span className="font-bold">{savedAuth.email || "Behzodubaydov710@gmail.com"}</span>
          </p>

          <label htmlFor="captcha-password" className="mt-5 block text-[24px]">
            Password <span className="text-[#c44d56]">*</span>
          </label>
          <input
            id="captcha-password"
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError("");
            }}
            className="mt-4 h-[59px] w-full rounded-[5px] border border-[#cfcfcf] bg-white px-4 text-[20px] text-[#333] outline-none transition-colors focus:border-[#24a847]"
            autoComplete="current-password"
          />
        </div>

        {error && (
          <div className="mt-5 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleVerify}
          disabled={isVerifying}
          className="mt-12 w-full rounded-[4px] bg-[#28a945] py-4 text-center text-[25px] leading-none text-white transition-colors hover:bg-[#23983d] disabled:opacity-70"
        >
          {isVerifying ? "Verifying..." : "Submit"}
        </button>
      </main>

      <style>{`
        .captcha-tile::before {
          content: "";
          position: absolute;
          inset: 0;
          background-image:
            radial-gradient(circle, rgba(255, 255, 255, 0.75) 0 0.8px, transparent 1px),
            radial-gradient(circle, rgba(46, 42, 58, 0.22) 0 0.7px, transparent 1px);
          background-position: 0 0, 3px 4px;
          background-size: 5px 5px, 6px 6px;
          opacity: 0.65;
          pointer-events: none;
        }

        .captcha-tile::after {
          content: "";
          position: absolute;
          inset: -20%;
          background: repeating-linear-gradient(
            115deg,
            transparent 0 8px,
            rgba(255, 255, 255, 0.18) 8px 10px
          );
          opacity: 0.55;
          pointer-events: none;
        }

        .captcha-number {
          position: relative;
          z-index: 1;
          display: flex;
          width: 100%;
          height: 100%;
          align-items: center;
          justify-content: center;
          font-family: "Comic Sans MS", "Bradley Hand", cursive;
          font-size: clamp(2.55rem, 13vw, 4.05rem);
          line-height: 1;
          font-weight: 400;
          text-shadow: 0 1px 0 rgba(255, 255, 255, 0.18);
          user-select: none;
        }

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
