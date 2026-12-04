import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import type { SpecialistMe } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { SpecialistDashboardView } from '@/components/SpecialistDashboardView';
import { SpecialistStatusView } from '@/components/SpecialistStatusView';

export default function SpecialistTabScreen() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const meQuery = useQuery({
    queryKey: ['specialist-me', accessToken],
    queryFn: () => api.get<SpecialistMe>('/specialist/me'),
    enabled: !!accessToken,
  });

  if (accessToken && meQuery.data?.state === 'approved') {
    return <SpecialistDashboardView hideBack edges={['top']} />;
  }

  return <SpecialistStatusView hideBack edges={['top']} />;
}
