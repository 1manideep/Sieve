// The ladder on the prompt card (F2) chooses the step before a question exists. When the proposal arrives the store
// starts the cloud choice at "the lines with the answer" (Nov 29, cloudScopeStart); a step the person picked on the
// card applies instead, through the store's own setStep, at the highest available step at or below it (40 section
// 12.2). Until they pick one, the card only shows the default.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { LadderStep } from '@sieve/shared';
import { useShallow } from 'zustand/shallow';
import type { AskStore } from './AskResult';
import { startingStep } from '../ApprovalCard/composedOptions';

export function usePreferredStep(useAsk: AskStore, initial: LadderStep): [LadderStep, (step: LadderStep) => void] {
  const [preferred, setPreferred] = useState<LadderStep>(initial);
  const [picked, setPicked] = useState(false);
  const { phase, requestId } = useAsk(useShallow((s) => ({ phase: s.phase, requestId: s.requestId })));
  const applied = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!picked || phase !== 'ready' || !requestId || applied.current === requestId) return;
    applied.current = requestId;
    const s = useAsk.getState();
    if (!s.proposal || s.proposal.outcome !== 'ready') return;
    const step = startingStep(s.proposal.options, preferred);
    if (step !== s.step) s.setStep(step);
  }, [picked, phase, requestId, preferred, useAsk]);
  const pick = useCallback((step: LadderStep) => {
    setPicked(true);
    setPreferred(step);
  }, []);
  return [preferred, pick];
}
