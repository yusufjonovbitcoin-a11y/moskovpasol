import { useEffect, useRef, useState } from "react";
import { setAuthData } from "@/hooks/useAuthStore";

const categoryOptions = ["Normal", "Premium", "Prime Time"];
const locationOptions = ["Tashkent"];
const visaTypeOptions = ["National Visa", "Short Term Visa(Maximum stay of 90 days)"];
const visaSubTypeOptions = ["Schengen Visa", "Study Visa", "TOURISM VISA", "TRANSIT VISA"];
const slotOptions = ["09:00-09:20", "09:20-09:40", "09:40-10:00", "10:00-10:20", "10:20-10:40"];

export default function OTP() {
  const [stage, setStage] = useState<"panel" | "slot" | "consent" | "applicant" | "liveness" | "services" | "success">("panel");
  const [form, setForm] = useState({
    category: "",
    appointmentFor: "Individual",
    location: "",
    visaType: "",
    visaSubType: "",
  });
  const [slotForm, setSlotForm] = useState({
    date: "",
    slot: "",
  });
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showSlotOptions, setShowSlotOptions] = useState(false);
  const [photoPreview, setPhotoPreview] = useState("");
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [photoConfirmed, setPhotoConfirmed] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [travelDates, setTravelDates] = useState({
    travelDate: "",
    arrivalDate: "",
    departureDate: "",
  });
  const [selectedApplicant, setSelectedApplicant] = useState("GAFOROVA YULDUZ");
  const [cameraStarted, setCameraStarted] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [serviceIndex, setServiceIndex] = useState(0);
  const [showBookingConfirm, setShowBookingConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const updateField = (field: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
  };

  const updateSlotField = (field: keyof typeof slotForm, value: string) => {
    setSlotForm((current) => ({ ...current, [field]: value }));
    setError("");
  };

  const handlePanelSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.category || !form.location || !form.visaType || !form.visaSubType) {
      setError("Please complete all required fields");
      return;
    }

    setError("");
    setStage("slot");
  };

  const handleSlotSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!slotForm.date || !slotForm.slot) {
      setError("Please select appointment date and slot");
      return;
    }

    setError("");
    setStage("consent");
  };

  const handleConsent = () => {
    setSubmitted(false);
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    localStorage.setItem("current_otp", code);
    setOtpCode(code);
    setOtpInput("");
    setStage("applicant");
  };

  const handlePhoto = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoPreview(String(reader.result || ""));
      setShowPhotoModal(true);
    };
    reader.readAsDataURL(file);
  };

  const updateTravelDate = (field: keyof typeof travelDates, value: string) => {
    setTravelDates((current) => ({ ...current, [field]: value }));
    setError("");
  };

  const submitApplicant = (event: React.FormEvent) => {
    event.preventDefault();
    if (otpInput !== otpCode) {
      setError("Please enter the OTP sent to your registered email");
      return;
    }
    if (!travelDates.travelDate || !travelDates.arrivalDate || !travelDates.departureDate || !selectedApplicant) {
      setError("Please complete the travel details and select an applicant");
      return;
    }

    setAuthData({ otpVerified: true, passportPhoto: photoPreview });
    setStage("liveness");
  };

  const startLiveness = async () => {
    try {
      setCameraError("");
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Camera is not available in this browser or connection");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      streamRef.current = stream;
      setCameraStarted(true);
      setSubmitted(true);
    } catch (err) {
      const error = err as DOMException;
      if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
        setCameraError("Camera permission was denied. Please allow camera access in your browser settings.");
      } else if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
        setCameraError("No camera was found on this device.");
      } else {
        setCameraError("Camera could not be started. Please try again.");
      }
    }
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (!cameraStarted || !streamRef.current || !videoRef.current) return;

    const video = videoRef.current;
    video.srcObject = streamRef.current;
    video.play().catch(() => {
      setCameraError("Camera started, but video playback was blocked. Tap Accept again.");
      setCameraStarted(false);
    });
  }, [cameraStarted]);

  useEffect(() => {
    if (!cameraStarted || stage !== "liveness") return;

    const timer = window.setTimeout(() => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      setCameraStarted(false);
      setServiceIndex(0);
      setStage("services");
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [cameraStarted, stage]);

  const downloadTextFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const serviceCards = [
    {
      title: "Premium Lounge",
      text: "Premium lounge offers quicker application submission and privacy & comfort in the visa application center",
      price: "RUB 660000",
      tone: "from-[#0c1825] to-[#1f2937]",
    },
    {
      title: "Travel Insurance",
      text: "Protect your journey with simple travel insurance support for your visa application.",
      price: "RUB 180000",
      tone: "from-[#123022] to-[#1d3d34]",
    },
    {
      title: "Courier Service",
      text: "Receive your documents through courier delivery after processing is completed.",
      price: "RUB 120000",
      tone: "from-[#2b2037] to-[#352644]",
    },
    {
      title: "SMS Notification",
      text: "Get status notifications for your appointment and application progress.",
      price: "RUB 45000",
      tone: "from-[#2d2415] to-[#493519]",
    },
  ];

  if (stage === "success") {
    return (
      <div className="min-h-screen bg-[#1d2025] text-[#d5d7dc]">
        <BlsDarkHeader />
        <main className="mx-auto max-w-[420px] px-4 pb-20 pt-14">
          <section className="rounded-[17px] bg-[#17191f] px-8 py-8 text-center">
            <h1 className="text-[30px] font-black text-white">🎊 Congratulations! 🎊</h1>
            <p className="mt-5 text-[24px] leading-8 text-[#aeb0b7]">Your appointment has been booked successfully</p>
            <div className="mt-7 rounded-[5px] border border-[#116735] bg-[#062612] px-5 py-5 text-[20px] leading-7 text-[#75c894]">
              Dear applicant, Your appointment details are sent to your email address. You can also download it from
              here. Kindly print and carry the appointment letter, application form and application check list when you
              visit visa application centre.
            </div>
            <button
              type="button"
              onClick={() => downloadTextFile("appointment.txt", "Appointment booked successfully")}
              className="mt-6 w-[295px] rounded-[8px] bg-[#efad18] px-4 py-4 text-[19px] font-bold text-white"
            >
              ▣ Download Appointment
            </button>
            <button
              type="button"
              onClick={() => downloadTextFile("application-bakhtiyorov-alirizo.txt", "Application - BAKHTIYOROV ALIRIZO")}
              className="mt-2 w-full rounded-[8px] bg-[#efad18] px-4 py-4 text-[19px] font-bold text-white"
            >
              ▣ Download Application - BAKHTIYOROV ALIRIZO
            </button>
          </section>
        </main>
      </div>
    );
  }

  if (stage === "services") {
    const card = serviceCards[serviceIndex];
    const isLast = serviceIndex >= serviceCards.length;

    return (
      <div className="min-h-screen bg-[#1d2025] text-[#d5d7dc]">
        <BlsDarkHeader />
        <main className="mx-auto max-w-[420px] px-3 pb-20 pt-9">
          {!isLast ? (
            <section className="rounded-[17px] bg-[#17191f] px-7 pb-9 pt-7">
              <div className={`h-[180px] rounded-[8px] bg-gradient-to-br ${card.tone}`} />
              <h1 className="mt-8 text-[27px] font-black text-white">{card.title}</h1>
              <p className="mt-5 text-[20px] leading-7 text-[#aeb0b7]">{card.text}</p>
              <p className="mt-6 text-[24px] font-black text-[#c80d3e]">{card.price}</p>
              <div className="mt-44 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setServiceIndex((index) => index + 1)}
                  className="text-[20px] font-bold text-[#7e8087]"
                >
                  Skip
                </button>
                <button
                  type="button"
                  onClick={() => setServiceIndex((index) => index + 1)}
                  className="rounded-[8px] bg-[#2ecb7f] px-5 py-4 text-[19px] font-bold text-white"
                >
                  Select & Continue
                </button>
              </div>
            </section>
          ) : (
            <section className="rounded-[17px] bg-[#17191f] px-7 py-8">
              <h1 className="text-[26px] font-black text-[#0d0d10]">Order Details</h1>
              <div className="mt-64 rounded-[17px] bg-[#202129] px-7 py-8">
                <h2 className="text-center text-[24px] font-bold text-[#08080b]">Order Summary</h2>
                <div className="mt-5 border-t border-[#343742] pt-6">
                  <div className="flex justify-between text-[18px]">
                    <span className="text-[#c80d3e]">BLS Service Fee X 1</span>
                    <span>RUB 250000</span>
                  </div>
                  <div className="mt-5 flex justify-between border-t border-[#343742] pt-5 text-[25px] font-black">
                    <span>Total</span>
                    <span>RUB 250000</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBookingConfirm(true)}
                  className="mt-8 w-full rounded-[8px] bg-[#9f710e] px-4 py-4 text-[19px] font-bold text-white"
                >
                  Book Appointment
                </button>
              </div>
            </section>
          )}

          {showBookingConfirm && (
            <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55">
              <div className="w-full max-w-[445px] rounded-t-[6px] bg-[#202329] text-[#aeb0b7]">
                <div className="flex items-center justify-between border-b border-[#30343a] px-5 py-5">
                  <h2 className="text-[20px] font-black text-white">Confirm Booking</h2>
                  <button type="button" onClick={() => setShowBookingConfirm(false)} className="text-[24px]">×</button>
                </div>
                <p className="border-b border-[#30343a] px-5 py-6 text-[19px]">Please confirm your appointment booking</p>
                <div className="flex justify-end gap-2 px-5 py-5">
                  <button type="button" className="rounded-[8px] bg-[#a60e37] px-5 py-4 text-[18px] font-bold text-[#d7a5b5]">Reject</button>
                  <button
                    type="button"
                    onClick={() => setStage("success")}
                    className="rounded-[8px] bg-[#168b5e] px-5 py-4 text-[18px] font-bold text-[#9bd7c1]"
                  >
                    Accept
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  if (stage === "liveness") {
    return (
      <div className="min-h-screen bg-[#17181d] text-[#d5d7dc]">
        {!cameraStarted ? (
          <>
            <BlsDarkHeader />
            <main className="mx-auto max-w-[420px] px-12 pb-20 pt-12">
              <h1 className="text-center text-[24px] font-black leading-8 text-[#d6d6da]">
                Book New Appointment -
                <br />
                Liveness Detection
              </h1>

              <section className="mt-32 rounded-[6px] border border-[#6d5708] bg-[#2c2400] px-7 pb-7 pt-5 text-center text-[#bd9b35]">
                <h2 className="text-[26px] font-black">Disclaimer</h2>
                <p className="mt-4 text-[19px] leading-7">
                  I grant permission and give my consent to BLS International for capturing of electronic images/Liveness
                  detection purpose. This is a requirement in order to complete online appointment request.
                </p>
                {cameraError && <p className="mt-4 text-sm text-red-300">{cameraError}</p>}
                <div className="mt-8 flex justify-center gap-2">
                  <button type="button" className="rounded-[8px] bg-[#a60e37] px-5 py-4 text-[19px] font-bold text-[#d7a5b5]">
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={startLiveness}
                    className="rounded-[8px] bg-[#168b5e] px-5 py-4 text-[19px] font-bold text-[#9bd7c1]"
                  >
                    Accept
                  </button>
                </div>
              </section>
            </main>
          </>
        ) : (
          <main className="relative min-h-screen overflow-hidden bg-[#f5f5f3] text-[#1f2933]">
            <button type="button" className="absolute left-4 top-6 z-20 text-[38px] leading-none text-[#3c3f45]">
              ×
            </button>
            <div className="absolute inset-x-0 top-[120px] flex justify-center">
              <div className="relative h-[470px] w-[300px] overflow-hidden rounded-[50%] border-[6px] border-[#13bdc8] shadow-[0_0_0_4px_rgba(19,189,200,0.2)]">
                <video
                  ref={videoRef}
                  className="h-full w-full object-cover"
                  playsInline
                  muted
                />
                <div className="absolute inset-x-9 top-8 flex justify-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white text-[28px] text-white">
                    ☺
                  </div>
                </div>
              </div>
            </div>
            <div className="absolute left-8 right-8 top-[246px] rounded-[8px] bg-black/55 px-3 py-2 text-center text-[28px] font-bold text-white">
              Great, don&apos;t move the device...
            </div>
            <button
              type="button"
              className="absolute bottom-24 left-1/2 w-[214px] -translate-x-1/2 rounded-[9px] bg-[#d4f6f8] py-5 text-[16px] font-bold text-[#00a5ad]"
            >
              Switch camera
            </button>
          </main>
        )}
      </div>
    );
  }

  if (stage === "applicant") {
    return (
      <div className="min-h-screen bg-[#1d2025] text-[#d5d7dc]">
        <BlsDarkHeader />

        <main className="mx-auto max-w-[420px] px-12 pb-20 pt-11">
          <h1 className="text-center text-[23px] font-black leading-7 text-white">
            Book New Appointment -
            <br />
            Applicant Selection
          </h1>

          <div className="mb-8 mt-16 flex justify-center">
            <BlsLogo size="medium" />
          </div>

          <form onSubmit={submitApplicant}>
            <Notice>Kindly upload your recent photo, preferably taken in last 6 months. File Size should be less than 200 KB <span className="text-[#cf4661]">*</span></Notice>

            <div className="mt-5 flex items-start gap-8">
              <div className="h-[198px] w-[154px] overflow-hidden rounded-[5px] bg-[#e7edf1]">
                {photoPreview ? (
                  <img src={photoPreview} alt="Applicant" className="h-full w-full object-cover" />
                ) : (
                  <div className="relative h-full w-full">
                    <div className="absolute left-1/2 top-7 h-20 w-20 -translate-x-1/2 rounded-full bg-[#aab0b4]" />
                    <div className="absolute bottom-[-26px] left-1/2 h-32 w-40 -translate-x-1/2 rounded-t-full bg-[#aab0b4]" />
                  </div>
                )}
              </div>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => handlePhoto(event.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-[6px] bg-[#30291f] px-5 py-3 text-[14px] font-bold text-[#efad18]"
                >
                  Browse
                </button>
              </div>
            </div>

            <Divider />

            <Notice>An OTP has been sent to your registered email. Please enter the OTP below. <span className="text-[#cf4661]">*</span></Notice>
            <input
              name="otp"
              type="text"
              value={otpInput}
              onChange={(event) => {
                setOtpInput(event.target.value.replace(/\D/g, "").slice(0, 6));
                setError("");
              }}
              className="mt-5 h-[45px] w-full rounded-[5px] border border-[#4b505a] bg-transparent px-4 text-[19px] text-white outline-none"
              autoComplete="one-time-code"
            />

            <Divider />

            <Notice>Please enter the travel details below</Notice>

            <TravelDateField label="Travel Date" name="travelDate" value={travelDates.travelDate} onChange={(value) => updateTravelDate("travelDate", value)} />
            <TravelDateField label="Intended Date Of Arrival" name="arrivalDate" value={travelDates.arrivalDate} onChange={(value) => updateTravelDate("arrivalDate", value)} />
            <TravelDateField label="Intended Date Of Departure" name="departureDate" value={travelDates.departureDate} onChange={(value) => updateTravelDate("departureDate", value)} />

            <Divider />

            <Notice>Please select your applicant from below list</Notice>
            <div className="mt-5 space-y-5">
              {[
                ["GAFOROVA YULDUZ", "1996-01-11", "FA8404169"],
                ["BAKHTIYOROV ALIRIZO", "2016-08-19", "FB2299233"],
                ["BAKHTIYOROVA ZAKHRO", "2021-12-04", "FB2279262"],
              ].map(([name, dob, passport]) => (
                <label key={name} className="flex gap-3 rounded-[6px] border border-[#444a54] bg-[#30343b] px-5 py-4 text-[20px] leading-8">
                  <input
                    type="radio"
                    name="applicant"
                    value={name}
                    checked={selectedApplicant === name}
                    onChange={(event) => setSelectedApplicant(event.target.value)}
                    className="mt-9 h-5 w-5"
                  />
                  <span>
                    <span>{name}</span>
                    <br />
                    <span>Date Of Birth: {dob}</span>
                    <br />
                    <span>Passport No: {passport}</span>
                    <br />
                    <span>Status: <span className="text-[#28c184]">OK</span></span>
                  </span>
                </label>
              ))}
            </div>

            {error && (
              <div className="mt-5 rounded-md border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                {error}
              </div>
            )}

            {submitted && (
              <div className="mt-5 rounded-md border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
                Applicant submitted successfully
              </div>
            )}

            <div className="mt-10 flex justify-center">
              <button type="submit" className="rounded-[8px] bg-[#efad18] px-8 py-4 text-[20px] font-bold leading-none text-white">
                Submit
              </button>
            </div>
          </form>
        </main>

        {showPhotoModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-2">
            <div className="w-full max-w-[445px] rounded-[6px] bg-[#202329] text-[#c7c9cf] shadow-2xl">
              <h2 className="border-b border-[#30343a] px-5 py-5 text-[20px] font-black text-white">Confirm Photo</h2>
              <p className="border-b border-[#30343a] px-5 py-6 text-[19px] leading-7">
                Your photograph will be validated at the Spain Visa Application Centre
              </p>
              <div className="flex justify-end gap-3 px-5 py-5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-[8px] bg-[#8a8b91] px-5 py-3 text-[18px] font-bold text-white"
                >
                  Change Photo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPhotoConfirmed(true);
                    setShowPhotoModal(false);
                  }}
                  className="rounded-[8px] bg-[#efad18] px-5 py-3 text-[18px] font-bold text-white"
                >
                  Understood
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (stage === "consent") {
    return (
      <div className="min-h-screen bg-[#111217] text-[#aeb0b7]">
        <main className="mx-auto flex min-h-screen max-w-[420px] flex-col justify-end">
          <section className="rounded-b-[4px] bg-[#202329] shadow-2xl">
            <div className="max-h-[600px] overflow-y-auto px-4 pb-10 pt-4 text-[17px] leading-[1.55]">
              <p>
                In compliance with applicable data protection regulations, the OFFICE informs you that the personal
                data provided in this application will be processed for the management of your appointment and for the
                provision of visa application services. The data may be communicated to the competent authorities where
                necessary for the processing of the application.
              </p>
              <p className="mt-4">
                You may exercise your rights of access, rectification, erasure, restriction of processing, portability,
                and objection in relation with the OFFICE for yourself or a third party. You could exercise these rights
                through a written paper directed towards the OFFICE Management.
              </p>
              <p className="mt-4">
                A written e-mail directed towards the OFFICE e-mail address. The OFFICE will provide the requested
                information in maximum period of a month from the application reception. Such period could be extended
                another two months in case its necessary, keeping in mind the complexity and the number of applications.
              </p>
              <p className="mt-4">
                You can retract the consent at any time, in case consent was granted for any specific purpose, without it
                affecting the legality of the treatment based on the previous consent before its withdrawal. You can
                submit a claim to the relevant Control Authority in matters of data protection. However, in the first
                instance, you can submit a claim to the Data Protection Delegate who will resolve your claim in a maximum
                period of two months.
              </p>
            </div>

            <div className="border-t border-[#30333a] px-6 py-5">
              <button
                type="button"
                className="w-full rounded-[7px] bg-[#8a8b91] px-4 py-3 text-[17px] font-bold leading-none tracking-wide text-white"
              >
                I disagree and don&apos;t give my consent
              </button>
              <button
                type="button"
                onClick={handleConsent}
                className="mt-4 w-full rounded-[7px] bg-[#efad18] px-4 py-3.5 text-[17px] font-bold leading-none tracking-wide text-white"
              >
                I agree to provide my consent
              </button>

              {submitted && (
                <div className="mt-4 rounded-md border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
                  Consent submitted successfully
                </div>
              )}
            </div>
          </section>
        </main>
      </div>
    );
  }

  if (stage === "slot") {
    return (
      <div className="min-h-screen bg-[#1d2025] text-[#d5d7dc]">
        <BlsDarkHeader />

        <main className="mx-auto max-w-[420px] px-11 pb-20 pt-11">
          <h1 className="text-center text-[23px] font-black leading-7 text-white">
            Book New Appointment - Slot
            <br />
            Selection
          </h1>

          <div className="mb-24 mt-16 flex justify-center">
            <BlsLogo size="medium" />
          </div>

          <form onSubmit={handleSlotSubmit}>
            <SlotField label="Appointment Date">
              <div className="relative">
                <input
                  name="appointmentDate"
                  type="text"
                  value={slotForm.date}
                  onChange={(event) => updateSlotField("date", event.target.value)}
                  className="h-[45px] w-full rounded-[4px] border border-[#d9d9dc] bg-[#fbf9fb] px-7 pr-12 text-[19px] text-[#5b6070] outline-none"
                  placeholder=""
                  readOnly
                />
                <button
                  type="button"
                  onClick={() => setShowCalendar((value) => !value)}
                  className="absolute right-0 top-0 flex h-[45px] w-10 items-center justify-center border-l border-[#d9d9dc] text-[#5b6070]"
                  aria-label="Open calendar"
                >
                  <i className="ri-calendar-line text-[19px]" />
                </button>
                {showCalendar && (
                  <CalendarPopup
                    onSelect={(value) => {
                      updateSlotField("date", value);
                      setShowCalendar(false);
                    }}
                  />
                )}
              </div>
            </SlotField>

            <SlotField label="Appointment Slot" className="mt-12">
              <SlotSelect
                value={slotForm.slot}
                open={showSlotOptions}
                onOpenChange={setShowSlotOptions}
                onChange={(value) => {
                  updateSlotField("slot", value);
                  setShowSlotOptions(false);
                }}
              />
            </SlotField>

            {error && (
              <div className="mt-5 rounded-md border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                {error}
              </div>
            )}

            {submitted && (
              <div className="mt-5 rounded-md border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
                Appointment slot submitted successfully
              </div>
            )}

            <div className="mt-5 flex justify-center">
              <button
                type="submit"
                className="rounded-[8px] bg-[#efad18] px-7 py-3.5 text-[20px] font-bold leading-none text-white transition-colors hover:bg-[#f2b52b]"
              >
                Submit
              </button>
            </div>

            <p className="mt-8 text-right text-[18px] text-[#a8a8ad]">
              ( <span className="text-[#cc4e68]">*</span>) Mandatory Field
            </p>
          </form>
        </main>

        <footer className="h-3 bg-[#07060d]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-[#555]">
      <main className="mx-auto max-w-[560px] px-12 pb-14 pt-14">
        <form
          onSubmit={handlePanelSubmit}
          className="rounded-[20px] bg-white px-6 pb-9 pt-8 shadow-[0_0_32px_rgba(196,210,218,0.55)]"
        >
          <div className="mb-28 flex justify-center">
            <BlsLogo size="large" />
          </div>

          <Field label="Category">
            <Select
              name="category"
              value={form.category}
              options={categoryOptions}
              onChange={(value) => updateField("category", value)}
            />
          </Field>

          <div className="mt-20">
            <label className="block text-[25px] leading-8 text-[#858585]">
              Appointment For<span className="text-[#b4434b]">*</span>
            </label>
            <div className="mt-5 flex items-center justify-center gap-20 text-[25px] text-[#737373]">
              {["Individual", "Family"].map((item) => (
                <label key={item} className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="appointmentFor"
                    value={item}
                    checked={form.appointmentFor === item}
                    onChange={(event) => updateField("appointmentFor", event.target.value)}
                    className="appointment-radio"
                  />
                  {item}
                </label>
              ))}
            </div>
          </div>

          <Field label="Location" className="mt-20">
            <Select
              name="location"
              value={form.location}
              options={locationOptions}
              onChange={(value) => updateField("location", value)}
            />
          </Field>

          <Field label="Visa Type" className="mt-8">
            <Select
              name="visaType"
              value={form.visaType}
              options={visaTypeOptions}
              onChange={(value) => updateField("visaType", value)}
            />
          </Field>

          <Field label="Visa Sub Type" className="mt-24">
            <Select
              name="visaSubType"
              value={form.visaSubType}
              options={visaSubTypeOptions}
              onChange={(value) => updateField("visaSubType", value)}
            />
          </Field>

          {error && (
            <div className="mt-6 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">
              {error}
            </div>
          )}

          <div className="mt-7 flex justify-center">
            <button
              type="submit"
              className="rounded-[10px] bg-[#c9962d] px-7 py-4 text-[26px] font-bold leading-none text-white transition-colors hover:bg-[#b88a27]"
            >
              Submit
            </button>
          </div>
        </form>
      </main>

      <footer className="bg-[#07060d] px-6 pb-9 pt-20">
        <div className="mx-auto max-w-[560px]">
          <BlsLogo size="footer" />
          <h1 className="mt-10 text-[35px] font-extrabold leading-tight text-[#c9962d]">BLS International</h1>
        </div>
      </footer>

      <style>{`
        .appointment-radio {
          width: 23px;
          height: 23px;
          accent-color: #c9962d;
        }
      `}</style>
    </div>
  );
}

function BlsLogo({ size }: { size: "large" | "medium" | "footer" }) {
  const classes = {
    large: "text-[57px] mt-[-6px] text-[14px]",
    medium: "text-[47px] mt-[-5px] text-[12px]",
    footer: "text-[52px] mt-[-5px] text-[13px]",
  }[size].split(" ");

  return (
    <div className="text-center font-black leading-none tracking-[-0.08em] text-[#8b8b8b]">
      <div className={classes[0]}>BLS</div>
      <div className={`${classes[1]} ${classes[2]} tracking-[-0.03em] text-[#bd8e29]`}>INTERNATIONAL</div>
    </div>
  );
}

function BlsDarkHeader() {
  return (
    <header className="border-b border-black/20 bg-[#1d2025]">
      <div className="mx-auto flex h-[73px] max-w-[420px] items-center justify-between overflow-hidden">
        <div className="ml-[-14px]">
          <BlsLogo size="footer" />
        </div>
        <div className="flex items-center gap-4">
          <i className="ri-search-line text-[31px] text-black" />
          <i className="ri-menu-line text-[38px] text-[#b9bcc3]" />
          <span className="text-[28px] leading-none">🇬🇧</span>
          <span className="text-[16px] text-[#d0d0d2]">English</span>
          <div className="h-9 w-9 rounded-md bg-[#ccd1d5]" />
        </div>
      </div>
    </header>
  );
}

function CalendarPopup({ onSelect }: { onSelect: (value: string) => void }) {
  const days = [
    { day: 13, type: "no" },
    { day: 14, type: "no" },
    { day: 15, type: "no" },
    { day: 16, type: "weekend" },
    { day: 17, type: "weekend" },
    { day: 18, type: "no" },
    { day: 19, type: "available" },
    { day: 20, type: "available" },
    { day: 21, type: "available" },
    { day: 22, type: "available" },
    { day: 23, type: "weekend" },
    { day: 24, type: "weekend" },
    { day: 25, type: "available" },
    { day: 26, type: "available" },
    { day: 27, type: "holiday" },
    { day: 28, type: "holiday" },
    { day: 29, type: "holiday" },
    { day: 30, type: "weekend" },
    { day: 31, type: "weekend" },
  ];

  const colorByType: Record<string, string> = {
    available: "bg-[#2ecb7f]",
    no: "bg-[#c80d3e]",
    weekend: "bg-[#74787f]",
    holiday: "bg-[#fac11a]",
  };

  return (
    <div className="absolute left-[-3px] top-[-380px] z-30 w-[302px] rounded-[2px] bg-[#fbf9fb] text-[#555b69] shadow-xl">
      <div className="flex h-[45px] items-center justify-between border-b border-[#d8d8d8] px-4 py-3 text-[18px]">
        <span>‹</span>
        <span>May 2026</span>
        <span>›</span>
      </div>
      <div className="grid grid-cols-7 px-4 py-3 text-center text-[17px]">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1 px-3 pb-8 pt-7">
        {Array.from({ length: 10 }).map((_, index) => (
          <span key={index} />
        ))}
        {days.map((item) => (
          <button
            key={item.day}
            type="button"
            data-available={item.type === "available" ? "true" : "false"}
            onClick={() => item.type === "available" && onSelect(`2026-05-${String(item.day).padStart(2, "0")}`)}
            className={`h-[38px] rounded-[4px] py-2 text-[16px] text-white ${colorByType[item.type]}`}
          >
            {item.day}
          </button>
        ))}
      </div>
      <p className="pb-3 text-center text-[18px]">Tuesday, May 12, 2026</p>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 px-4 pb-5 text-[12px]">
        <Legend color="bg-[#2ecb7f]" label="Appointment Available" />
        <Legend color="bg-[#c80d3e]" label="No Slot Available" />
        <Legend color="bg-[#74787f]" label="Weekend" />
        <Legend color="bg-[#fac11a]" label="Embassy/Public Holiday" />
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`h-4 w-4 rounded-[2px] ${color}`} />
      <span>{label}</span>
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-[6px] border border-[#715909] bg-[#342900] px-5 py-5 text-center text-[19px] leading-7 text-[#f0cf56]">
      {children}
    </div>
  );
}

function Divider() {
  return <div className="my-9 h-px bg-[#343840]" />;
}

function TravelDateField({
  label,
  name,
  value,
  onChange,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="mt-6">
      <label className="mb-3 block text-[20px] text-[#b8bac0]">
        {label} <span className="text-[#cf4661]">*</span>
      </label>
      <div className="relative">
        <input
          name={name}
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-[49px] w-full rounded-[5px] border border-[#d9d9dc] bg-[#fbf9fb] px-4 pr-12 text-[18px] text-[#4f5662] outline-none"
          readOnly
        />
        <button
          type="button"
          onClick={() => onChange(name === "departureDate" ? "2026-05-30" : "2026-05-19")}
          className="absolute right-0 top-0 flex h-[49px] w-10 items-center justify-center border-l border-[#d9d9dc] text-[#4f5662]"
          aria-label={`Select ${label}`}
        >
          <i className="ri-calendar-line text-[19px]" />
        </button>
      </div>
    </div>
  );
}

function SlotField({
  label,
  className = "mt-0",
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label className="mb-3 block text-[18px] leading-7 text-[#b3b4bb]">
        {label} <span className="text-[#c9455f]">*</span>
      </label>
      {children}
    </div>
  );
}

function Field({
  label,
  className = "mt-0",
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label className="mb-4 block text-[25px] leading-8 text-[#858585]">
        {label} <span className="text-[#b4434b]">*</span>
      </label>
      {children}
    </div>
  );
}

function Select({
  name,
  value,
  options,
  onChange,
  darkFocus = false,
}: {
  name: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  darkFocus?: boolean;
}) {
  return (
    <div className="relative">
      <select
        name={name}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`h-[53px] w-full appearance-none rounded-[5px] border border-[#cfcfcf] bg-gradient-to-b from-white to-[#f3f3f3] px-4 pr-11 text-[25px] text-[#4f5662] outline-none transition-colors ${
          darkFocus ? "focus:bg-gradient-to-b focus:from-[#c8d0de] focus:to-[#b8c1d0]" : "focus:border-[#b4bdcb]"
        }`}
      >
        <option value="">--Select--</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-[18px] text-[#4f5662]">
        ▾
      </span>
    </div>
  );
}

function SlotSelect({
  value,
  open,
  onOpenChange,
  onChange,
}: {
  value: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative">
      <input type="hidden" name="appointmentSlot" value={value} />
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        className="flex h-[53px] w-full items-center justify-between rounded-[5px] border border-[#cfcfcf] bg-gradient-to-b from-white to-[#f3f3f3] px-4 text-left text-[25px] text-[#4f5662]"
      >
        <span>{value || "--Select--"}</span>
        <span className="text-[18px]">▾</span>
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-[53px] z-40 overflow-hidden rounded-b-[4px] border border-[#aeb4bd] bg-[#f7f7f8] shadow-xl">
          <div className="relative border-b border-[#c8cbd0] bg-white p-1">
            <input className="h-[42px] w-full rounded-[3px] border border-[#aeb4bd] bg-white px-3 pr-10 text-[18px] outline-none" />
            <i className="ri-search-line absolute right-4 top-1/2 -translate-y-1/2 text-[25px] text-[#4f5662]" />
          </div>

          <button
            type="button"
            onClick={() => onChange("")}
            className="block w-full bg-gradient-to-b from-[#3fb7ee] to-[#1689c4] px-4 py-2 text-left text-[20px] text-white"
          >
            --Select--
          </button>

          {slotOptions.map((slot, index) => {
            const available = index === 0;
            return (
              <button
                key={slot}
                type="button"
                data-available={available ? "true" : "false"}
                onClick={() => onChange(slot)}
                className={`block w-full px-6 py-2 text-left text-[20px] text-white ${
                  available ? "bg-[#2ecb7f] hover:bg-[#27b872]" : "bg-[#c80d3e] hover:bg-[#b30b37]"
                } ${value === slot ? "ring-2 ring-inset ring-white/60" : ""}`}
              >
                {slot}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
