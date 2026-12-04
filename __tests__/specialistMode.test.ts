jest.mock('@/store/useAuthStore', () => ({
  useAuthStore: jest.fn(),
}));

import { getVisibleTabNames } from '@/hooks/useSpecialistMode';

describe('specialist tab visibility', () => {
  it('shows only Home, Clinic, and Learn tabs when specialist is logged in', () => {
    const tabs = getVisibleTabNames(true);
    expect(tabs).toEqual(['index', 'specialist', 'learn']);
    expect(tabs).not.toContain('doctors');
    expect(tabs).not.toContain('bookings');
  });

  it('shows patient tabs and hides Clinic tab for patients and guests', () => {
    const tabs = getVisibleTabNames(false);
    expect(tabs).toEqual(['index', 'doctors', 'bookings', 'learn']);
    expect(tabs).not.toContain('specialist');
  });
});
