import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

type ProcessStep = {
  id: number;
  title: string;
  subtitle: string;
  action: string;
  imageClass: string;
};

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

const TARGET_OPTIONS = ["332", "725", "822", "468", "504"];
const DECOY_OPTIONS = ["140", "759", "970", "744", "886", "112", "924", "957", "607", "785"];
const TILE_BACKGROUNDS = [
  "linear-gradient(145deg, #d8bfa1, #c7ad90)",
  "linear-gradient(145deg, #f7edf6, #e7e1e8)",
  "linear-gradient(145deg, #edf9f9, #e8f0ef)",
  "linear-gradient(145deg, #99eadc, #8ad7cb)",
  "linear-gradient(145deg, #8bdcc8, #6fcab7)",
  "linear-gradient(145deg, #f8f0f0, #e9dfdf)",
  "linear-gradient(145deg, #f1c5ed, #ddb3dc)",
  "linear-gradient(145deg, #f7fbf4, #e9f3e6)",
  "linear-gradient(145deg, #f6b989, #e9a570)",
];
const INK_COLORS = ["#0c7a58", "#2dbd61", "#b74c39", "#2364db", "#b26ee4", "#7a9681"];

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function shuffle<T>(items: T[]): T[] {
  return [...items].sort(() => Math.random() - 0.5);
}

function buildCaptcha() {
  const target = pickRandom(TARGET_OPTIONS);
  const targetCount = Math.random() > 0.35 ? 3 : 2;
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
      underline: Math.random() > 0.64,
    })),
  };
}

const steps: ProcessStep[] = [
  {
    id: 1,
    title: "Step 1",
    subtitle: "Know Your Visa Type",
    action: "View Visa Type",
    imageClass: "visa-illustration-blue",
  },
  {
    id: 2,
    title: "STEP 2",
    subtitle: "Book your Appointment",
    action: "Book Now",
    imageClass: "visa-illustration-red",
  },
];

export default function Identity() {
  const navigate = useNavigate();
  const [activeIndex, setActiveIndex] = useState(0);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [showStepCaptcha, setShowStepCaptcha] = useState(false);
  const [captchaNextStep, setCaptchaNextStep] = useState<"step2" | "otp">("step2");
  const [{ target, tiles }, setCaptcha] = useState(() => buildCaptcha());
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [captchaError, setCaptchaError] = useState("");

  const activeStep = steps[activeIndex];
  const correctIds = useMemo(
    () => tiles.filter((tile) => tile.value === target).map((tile) => tile.id).sort(),
    [target, tiles]
  );

  const goToStep = (direction: 1 | -1) => {
    setActiveIndex((current) => {
      const next = current + direction;
      if (next < 0) return steps.length - 1;
      if (next >= steps.length) return 0;
      return next;
    });
  };

  const handleTouchEnd = (clientX: number) => {
    if (touchStart === null) return;
    const distance = touchStart - clientX;
    if (Math.abs(distance) > 45) {
      goToStep(distance > 0 ? 1 : -1);
    }
    setTouchStart(null);
  };

  const handleAction = () => {
    if (activeStep.id === 1) {
      return;
    }
    setCaptchaNextStep("otp");
    reloadCaptcha();
    setShowStepCaptcha(true);
  };

  const reloadCaptcha = () => {
    setCaptcha(buildCaptcha());
    setSelectedIds([]);
    setCaptchaError("");
  };

  const toggleTile = (id: string) => {
    setCaptchaError("");
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  };

  const submitStepCaptcha = () => {
    const selected = [...selectedIds].sort();
    const ok = selected.length === correctIds.length && selected.every((id, index) => id === correctIds[index]);
    if (!ok) {
      setCaptchaError("Incorrect selection. Please try again.");
      setTimeout(reloadCaptcha, 450);
      return;
    }

    if (captchaNextStep === "otp") {
      navigate("/otp");
      return;
    }

    setShowStepCaptcha(false);
    setActiveIndex(1);
    setSelectedIds([]);
    setCaptchaError("");
  };

  return (
    <div className="min-h-screen bg-white text-[#111318]">
      <header className="sticky top-0 z-20 border-b border-[#ededed] bg-white/95">
        <div className="mx-auto flex h-[82px] max-w-[560px] items-center justify-between px-0">
          <div className="max-w-[88px] overflow-hidden font-black leading-none tracking-[-0.08em] text-[#8b8b8b]">
            <div className="text-[25px]">BLS</div>
            <div className="mt-[-3px] text-[7px] tracking-[-0.03em] text-[#bd8e29]">INTERNATIONAL</div>
          </div>

          <div className="flex items-center gap-7 text-[#111]">
            <button type="button" className="flex h-10 w-10 items-center justify-center" aria-label="Search">
              <i className="ri-search-line text-[32px] text-[#727272]" />
            </button>
            <button type="button" className="flex h-10 w-10 items-center justify-center" aria-label="Menu">
              <i className="ri-menu-line text-[42px]" />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-[31px] leading-none">🇬🇧</span>
              <span className="text-[17px] text-[#5d5d5d]">English</span>
            </div>
            <button type="button" className="mr-[-10px] h-7 w-14 rounded-full bg-[#cdd2d6]" aria-label="Profile" />
          </div>
        </div>
      </header>

      {showStepCaptcha ? (
        <main className="mx-auto max-w-[560px] px-5 pb-36 pt-11">
          <div className="mb-8 flex justify-center">
            <div className="text-center font-black leading-none tracking-[-0.08em] text-[#8b8b8b]">
              <div className="text-[48px]">BLS</div>
              <div className="mt-[-5px] text-[12px] tracking-[-0.03em] text-[#bd8e29]">INTERNATIONAL</div>
            </div>
          </div>

          <div className="rounded-[7px] bg-[#eef8ff] p-3 shadow-sm">
            <p className="px-5 py-7 text-[24px] leading-8 text-[#77797e]">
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
                    className={`captcha-tile relative aspect-square overflow-hidden rounded-[6px] border-[5px] transition-colors duration-150 ${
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
                        className="absolute left-[23%] right-[22%] top-[63%] h-[4px] opacity-80"
                        style={{ background: tile.accent }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between px-4 py-8">
            <button
              type="button"
              onClick={() => {
                setSelectedIds([]);
                setCaptchaError("");
              }}
              className="text-[25px] text-[#ad8a2f] transition-colors hover:text-[#c49b36]"
            >
              Clear Selection
            </button>
            <button
              type="button"
              onClick={reloadCaptcha}
              className="text-[25px] text-[#ad8a2f] transition-colors hover:text-[#c49b36]"
            >
              Reload
            </button>
          </div>

          {captchaError && (
            <div className="mb-5 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">
              {captchaError}
            </div>
          )}

          <button
            type="button"
            onClick={submitStepCaptcha}
            className="w-full rounded-[8px] bg-[#c89628] py-5 text-center text-[26px] font-bold leading-none text-white transition-colors hover:bg-[#b98a24]"
          >
            Submit
          </button>
        </main>
      ) : (
      <main className="mx-auto max-w-[560px] px-6 pb-16 pt-[132px]">
        <h1 className="text-[34px] font-black leading-tight tracking-[-0.02em] text-[#101218]">
          VISA APPLICATION PROCESS
        </h1>

        <p className="mt-7 text-[25px] leading-[1.5] tracking-wide text-[#77797e]">
          Welcome to the website of the Spain Visa Application Centre. This website provides information on how to apply
          for a Schengen visa to travel to Spain as your main country of destination. The guidelines listed on this site
          are to help you to prepare your documents as accurately as possible. This will reduce the chances of your
          application being delayed or rejected due to incomplete or faulty submission of documents.
        </p>

        <section
          className="relative mt-11"
          onTouchStart={(event) => setTouchStart(event.touches[0].clientX)}
          onTouchEnd={(event) => handleTouchEnd(event.changedTouches[0].clientX)}
        >
          <div className={`${activeStep.imageClass} relative h-[337px] overflow-hidden rounded-[20px] transition-colors`}>
            <div className="absolute inset-0 opacity-45 visa-map" />
            <div className="absolute inset-x-0 bottom-0 h-[78px] bg-gradient-to-t from-black/10 to-transparent" />

            {activeStep.id === 1 ? (
              <div className="visa-doc-scene">
                <div className="hand left-hand" />
                <div className="visa-paper">
                  <div className="visa-stamp" />
                  <div className="visa-globe" />
                  <div className="visa-photo" />
                  <div className="visa-line w-24" />
                  <div className="visa-line w-20" />
                  <div className="visa-line w-28" />
                </div>
                <div className="hand right-hand" />
              </div>
            ) : (
              <div className="appointment-scene">
                <div className="clipboard" />
                <div className="monitor">
                  <div className="monitor-bar" />
                  <div className="monitor-row w-40" />
                  <div className="monitor-row w-32" />
                  <div className="calendar-mini" />
                </div>
                <div className="magnifier" />
                <div className="coin" />
                <div className="person-mini" />
              </div>
            )}
          </div>

          <div className="relative mx-auto mt-[-94px] w-[84%] rounded-[9px] bg-white px-5 pb-6 pt-7 text-center shadow-[0_22px_42px_rgba(44,55,72,0.14)]">
            <h2 className="text-[26px] font-black leading-none text-[#111318]">{activeStep.title}</h2>
            <p className="mt-5 text-[22px] leading-7 text-[#77797e]">{activeStep.subtitle}</p>
            <button
              type="button"
              onClick={handleAction}
              className="mt-5 rounded-[8px] bg-[#f7f3e8] px-6 py-3 text-[19px] font-extrabold leading-none tracking-wide text-[#ae8b2f] transition-colors hover:bg-[#efe6d2]"
            >
              {activeStep.action}
            </button>
          </div>

          <div className="mt-7 flex justify-center gap-2">
            {steps.map((step, index) => (
              <button
                key={step.id}
                type="button"
                aria-label={`Show step ${step.id}`}
                onClick={() => setActiveIndex(index)}
                className={`h-2.5 rounded-full transition-all ${index === activeIndex ? "w-8 bg-[#c29933]" : "w-2.5 bg-[#d8d8d8]"}`}
              />
            ))}
          </div>
        </section>
      </main>
      )}

      <style>{`
        .visa-illustration-blue {
          background: linear-gradient(180deg, #99d0fb 0%, #8fc9f5 100%);
        }

        .visa-illustration-red {
          background: linear-gradient(180deg, #b86978 0%, #c47a61 72%, #f1a03c 72%, #ef9634 100%);
        }

        .visa-map {
          background:
            radial-gradient(circle at 22% 32%, rgba(255,255,255,0.65) 0 6px, transparent 7px),
            radial-gradient(circle at 74% 18%, rgba(255,255,255,0.7) 0 4px, transparent 5px),
            radial-gradient(ellipse at 26% 28%, rgba(255,255,255,0.55) 0 17%, transparent 18%),
            radial-gradient(ellipse at 72% 34%, rgba(255,255,255,0.5) 0 20%, transparent 21%);
        }

        .visa-doc-scene {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          padding-top: 30px;
        }

        .visa-paper {
          position: relative;
          width: 170px;
          height: 215px;
          transform: rotate(13deg);
          border-radius: 8px;
          background: #f5f2ec;
          box-shadow: 0 12px 0 rgba(29, 43, 62, 0.24);
        }

        .visa-stamp {
          position: absolute;
          left: 28px;
          top: 25px;
          width: 42px;
          height: 28px;
          transform: rotate(-13deg);
          border: 4px double #d06454;
        }

        .visa-globe {
          position: absolute;
          right: 34px;
          top: 37px;
          width: 55px;
          height: 55px;
          border-radius: 50%;
          border: 5px solid #f5cf73;
        }

        .visa-photo {
          position: absolute;
          left: 24px;
          bottom: 42px;
          width: 44px;
          height: 50px;
          border-radius: 18px 18px 5px 5px;
          background: linear-gradient(#79462e 0 38%, #f0c39b 38% 68%, #323a46 68%);
        }

        .visa-line {
          position: relative;
          left: 80px;
          top: 120px;
          height: 5px;
          margin-top: 12px;
          border-radius: 99px;
          background: #76a8d6;
        }

        .hand {
          position: absolute;
          bottom: 30px;
          width: 76px;
          height: 138px;
          border-radius: 36px 36px 18px 18px;
          background: #ffc58a;
        }

        .left-hand {
          left: 118px;
          transform: rotate(24deg);
        }

        .right-hand {
          right: 103px;
          transform: rotate(-23deg);
        }

        .appointment-scene {
          position: absolute;
          inset: 0;
        }

        .clipboard {
          position: absolute;
          left: 74px;
          top: 72px;
          width: 110px;
          height: 135px;
          border-radius: 6px;
          background: #f2f4f5;
          box-shadow: inset 0 0 0 9px rgba(210, 217, 220, 0.55);
        }

        .clipboard::before {
          content: "";
          position: absolute;
          left: 37px;
          top: -30px;
          width: 38px;
          height: 39px;
          border-radius: 20px 20px 6px 6px;
          background: #e0ad25;
        }

        .monitor {
          position: absolute;
          left: 132px;
          top: 112px;
          width: 210px;
          height: 132px;
          border-radius: 8px;
          border: 10px solid #47505c;
          background: #dcecf2;
        }

        .monitor-bar {
          height: 22px;
          background: #eef7f9;
          border-bottom: 1px solid #b4ccd4;
        }

        .monitor-row {
          height: 9px;
          margin: 16px 0 0 22px;
          border-radius: 99px;
          background: #7ec4dd;
        }

        .calendar-mini {
          position: absolute;
          right: 16px;
          bottom: 20px;
          width: 58px;
          height: 50px;
          border-radius: 4px;
          background: repeating-linear-gradient(90deg, #eff4f6 0 13px, #cddce2 13px 14px);
          box-shadow: inset 0 12px 0 #f4a04b;
        }

        .magnifier {
          position: absolute;
          left: 105px;
          bottom: 78px;
          width: 68px;
          height: 68px;
          border-radius: 50%;
          border: 8px solid #17202a;
        }

        .magnifier::after {
          content: "";
          position: absolute;
          right: -31px;
          bottom: -16px;
          width: 48px;
          height: 9px;
          transform: rotate(35deg);
          border-radius: 99px;
          background: #17202a;
        }

        .coin {
          position: absolute;
          left: 268px;
          bottom: 78px;
          width: 54px;
          height: 54px;
          border-radius: 50%;
          background: #e5a83b;
        }

        .person-mini {
          position: absolute;
          right: 78px;
          top: 102px;
          width: 38px;
          height: 84px;
          border-radius: 20px 20px 4px 4px;
          background: linear-gradient(#f2c28d 0 20%, #fff 20% 62%, #323947 62%);
        }

        .captcha-tile::before {
          content: "";
          position: absolute;
          inset: 0;
          background-image:
            radial-gradient(circle, rgba(255, 255, 255, 0.8) 0 0.8px, transparent 1px),
            radial-gradient(circle, rgba(46, 42, 58, 0.24) 0 0.7px, transparent 1px);
          background-position: 0 0, 3px 4px;
          background-size: 5px 5px, 6px 6px;
          opacity: 0.68;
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
          font-size: clamp(3rem, 14vw, 4.4rem);
          line-height: 1;
          font-weight: 700;
          text-shadow: 0 1px 0 rgba(255, 255, 255, 0.18);
          user-select: none;
        }
      `}</style>
    </div>
  );
}
