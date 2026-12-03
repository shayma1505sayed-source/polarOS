import React, { useEffect, useState } from 'react';
import { OSProvider, useOS } from './context/OSContext';
import { BootScreen } from './components/BootScreen';
import { LockScreen } from './components/LockScreen';
import { Desktop } from './components/Desktop';
import { ActivationWizard, WizardStep } from './components/ActivationWizard';
import { OfflineIndicator } from './components/OfflineIndicator';

const PolarShell: React.FC = () => {
  const {
    booted,
    locked,
    firstSetupCompleted,
    showActivationWizard,
    wizardRequestedStep,
    returnDesktopAfterBoot,
  } = useOS();

  if (!booted) {
    return (
      <>
        <BootScreen />
        <OfflineIndicator />
      </>
    );
  }

  if (showActivationWizard || (!firstSetupCompleted && !returnDesktopAfterBoot)) {
    const startStep: WizardStep =
      (wizardRequestedStep as WizardStep) ||
      (firstSetupCompleted && showActivationWizard ? 'device' : 'account');

    return (
      <>
        <ActivationWizard initialStep={startStep} />
        <OfflineIndicator />
      </>
    );
  }

  if (locked) {
    return (
      <>
        <LockScreen />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <>
      <Desktop />
      <OfflineIndicator />
    </>
  );
};

export default function App() {
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  return (
    <OSProvider>
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <PolarShell />
    </OSProvider>
  );
}
