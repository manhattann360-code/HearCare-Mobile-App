import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import type { SpecialistMe, SpecialistState } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';

export function getVisibleTabNames(isSpecialist: boolean): string[] {
  return isSpecialist ? ['index', 'specialist', 'learn'] : ['index', 'doctors', 'bookings', 'learn'];
}

export function useSpecialistMode() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const query = useQuery({
    queryKey: ['specialist-me', accessToken],
    queryFn: () => api.get<SpecialistMe>('/specialist/me'),
    enabled: !!accessToken,
    staleTime: 60_000,
  });

  const spState: SpecialistState = accessToken ? (query.data?.state ?? 'none') : 'none';
  const isSpecialist = Boolean(accessToken && spState !== 'none');
  const isResolvingRole = Boolean(accessToken && query.isPending);
  const audiologist = query.data?.audiologist ?? null;
  const application = query.data?.application ?? null;

  return {
    ...query,
    spState,
    isSpecialist,
    isResolvingRole,
    audiologist,
    application,
  };
}
