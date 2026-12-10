'use client';

import { useEffect, useState } from 'react';
import { getJobService, type JobService } from '@/lib/jobs/service';

/** This tab's job service, once it is ready; null before that and during the static render. */
export function useJobService(): { service: JobService | null; failed: boolean } {
  const [state, setState] = useState<{ service: JobService | null; failed: boolean }>({ service: null, failed: false });
  useEffect(() => {
    let live = true;
    getJobService().then(
      (service) => live && setState({ service, failed: false }),
      () => live && setState({ service: null, failed: true }),
    );
    return () => {
      live = false;
    };
  }, []);
  return state;
}
