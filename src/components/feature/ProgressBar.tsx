import React from "react";

interface ProgressBarProps {
  currentStep: number;
  totalSteps?: number;
}

export default function ProgressBar({ currentStep, totalSteps = 4 }: ProgressBarProps) {
  const steps = Array.from({ length: totalSteps }, (_, i) => i + 1);

  return (
    <div className="w-full px-4 pt-6 pb-2">
      <div className="max-w-md mx-auto">
        <div className="flex items-center justify-between mb-2">
          {steps.map((step) => (
            <React.Fragment key={step}>
              <div className="flex flex-col items-center">
                <div
                  className={`
                    w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-all duration-500
                    ${
                      step < currentStep
                        ? "bg-accent text-white"
                        : step === currentStep
                        ? "bg-accent text-white ring-2 ring-accent/30 ring-offset-2 ring-offset-bg-dark"
                        : "bg-white/5 text-text-muted border border-white/10"
                    }
                  `}
                >
                  {step < currentStep ? (
                    <i className="ri-check-line text-sm" />
                  ) : (
                    step
                  )}
                </div>
                <span
                  className={`
                    text-[10px] mt-1.5 font-medium tracking-wide uppercase transition-colors duration-300
                    ${step <= currentStep ? "text-accent" : "text-text-muted"}
                  `}
                >
                  {step === 1 && "Login"}
                  {step === 2 && "Captcha"}
                  {step === 3 && "Identity"}
                  {step === 4 && "Verify"}
                </span>
              </div>
              {step < totalSteps && (
                <div className="flex-1 h-px mx-2 bg-white/10 relative">
                  <div
                    className="absolute inset-0 bg-accent transition-all duration-700 ease-out"
                    style={{ width: step < currentStep ? "100%" : "0%" }}
                  />
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
        <div className="text-center mt-1">
          <span className="text-xs text-text-muted font-inter">
            Step {currentStep} of {totalSteps}
          </span>
        </div>
      </div>
    </div>
  );
}