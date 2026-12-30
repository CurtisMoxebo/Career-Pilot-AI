import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, type AuthUser } from '../../../providers/auth-provider.js';
import { I18nProvider } from '../../../providers/i18n-provider.js';
import { ThemeProvider } from '../../../providers/theme-provider.js';
import { SettingsPage } from '../SettingsPage.js';

const MOCK_USER: AuthUser = {
  id: 'usr_1',
  email: 'elena@example.org',
  fullName: 'Elena Rostova',
  preferredLocale: 'en',
  preferredTheme: 'light',
  piiRedactionEnabled: true,
  consentVersion: 'v2.4',
};

function makeJsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

describe('Profile & Career Preferences Management UI (US-3.2)', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  function createProfileFetchMock() {
    let seq = 10;
    return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;

      if (url.endsWith('/account/settings')) {
        return makeJsonResponse({
          data: {
            id: 'usr_1',
            email: 'elena@example.org',
            hasPassword: true,
            preferredLocale: 'en',
            preferredTheme: 'light',
            consentVersion: 'v2.4',
            consentAcceptedAt: '2026-12-10T00:00:00.000Z',
            piiRedactionEnabled: true,
            connectedAccounts: [],
          },
        });
      }
      if (url.endsWith('/profile') && method === 'GET') {
        return makeJsonResponse({
          data: {
            id: 'prof_1',
            userId: 'usr_1',
            fullName: 'Elena Rostova',
            summary: 'Staff Product Engineer',
            phone: '+1 (514) 555-0192',
            location: 'Montreal, QC',
            linkedinUrl: 'https://linkedin.com/in/elena',
            portfolioUrl: 'https://elena.dev',
            updatedAt: '2026-12-20T00:00:00.000Z',
          },
        });
      }
      if (url.endsWith('/profile') && method === 'PUT') {
        return makeJsonResponse({ data: { id: 'prof_1', userId: 'usr_1', ...body } });
      }
      if (url.endsWith('/profile/experiences') && method === 'GET') {
        return makeJsonResponse({
          data: [
            {
              id: 'exp_1',
              userId: 'usr_1',
              company: 'Vercel',
              title: 'Senior Frontend Engineer',
              location: 'Remote',
              startDate: '2023-01-01T00:00:00.000Z',
              endDate: null,
              isCurrent: true,
              description: 'Edge caching & design systems',
            },
          ],
        });
      }
      if (url.endsWith('/profile/experiences') && method === 'POST') {
        return makeJsonResponse(
          { data: { id: `exp_${seq++}`, userId: 'usr_1', ...body } },
          201,
        );
      }
      if (url.includes('/profile/experiences/') && method === 'PUT') {
        const id = url.split('/').pop();
        return makeJsonResponse({ data: { id, userId: 'usr_1', ...body } });
      }
      if (url.includes('/profile/experiences/') && method === 'DELETE') {
        return makeJsonResponse({ data: { deleted: true } });
      }
      if (url.endsWith('/profile/educations') && method === 'GET') {
        return makeJsonResponse({
          data: [
            {
              id: 'edu_1',
              userId: 'usr_1',
              institution: 'McGill University',
              degree: 'B.Eng.',
              fieldOfStudy: 'Software Engineering',
              startDate: '2015-09-01T00:00:00.000Z',
              endDate: '2019-05-01T00:00:00.000Z',
              description: 'WCAG CPACC Certified',
            },
          ],
        });
      }
      if (url.endsWith('/profile/educations') && method === 'POST') {
        return makeJsonResponse(
          { data: { id: `edu_${seq++}`, userId: 'usr_1', ...body } },
          201,
        );
      }
      if (url.includes('/profile/educations/') && method === 'PUT') {
        const id = url.split('/').pop();
        return makeJsonResponse({ data: { id, userId: 'usr_1', ...body } });
      }
      if (url.includes('/profile/educations/') && method === 'DELETE') {
        return makeJsonResponse({ data: { deleted: true } });
      }
      if (url.includes('/profile/skills/catalog')) {
        return makeJsonResponse({
          data: [
            {
              id: 'sk_ts',
              name: 'TypeScript',
              normalizedName: 'typescript',
              category: 'language',
            },
            {
              id: 'sk_gql',
              name: 'GraphQL',
              normalizedName: 'graphql',
              category: 'backend',
            },
          ],
        });
      }
      if (url.endsWith('/profile/skills') && method === 'GET') {
        return makeJsonResponse({
          data: [
            {
              id: 'usk_1',
              userId: 'usr_1',
              skillId: 'sk_ts',
              skillName: 'TypeScript',
              normalizedName: 'typescript',
              category: 'language',
              proficiencyLevel: 'expert',
              evidence: '7 years',
            },
          ],
        });
      }
      if (url.endsWith('/profile/skills') && method === 'POST') {
        return makeJsonResponse(
          {
            data: {
              id: `usk_${seq++}`,
              userId: 'usr_1',
              skillId: 'sk_gql',
              skillName: body.skillName,
              normalizedName: String(body.skillName).toLowerCase(),
              category: 'backend',
              proficiencyLevel: body.proficiencyLevel,
              evidence: body.evidence ?? null,
            },
          },
          201,
        );
      }
      if (url.includes('/profile/skills/') && method === 'PUT') {
        const id = url.split('/').pop();
        return makeJsonResponse({
          data: {
            id,
            userId: 'usr_1',
            skillId: 'sk_ts',
            skillName: 'TypeScript',
            normalizedName: 'typescript',
            category: 'language',
            proficiencyLevel: body.proficiencyLevel,
            evidence: body.evidence ?? null,
          },
        });
      }
      if (url.includes('/profile/skills/') && method === 'DELETE') {
        return makeJsonResponse({ data: { deleted: true } });
      }
      if (url.endsWith('/profile/preferences') && method === 'GET') {
        return makeJsonResponse({
          data: {
            id: 'pref_1',
            userId: 'usr_1',
            targetRoles: ['Staff Product Engineer'],
            preferredLocations: ['Montreal, QC'],
            workMode: 'remote',
            seniorityLevel: 'staff',
            searchSettings: {
              includeRemoteWorldwide: true,
              minSalary: 160000,
              maxSalary: 220000,
              currency: 'CAD',
            },
            updatedAt: '2026-12-20T00:00:00.000Z',
          },
        });
      }
      return makeJsonResponse({ data: body ?? { ok: true } });
    }) as unknown as typeof fetch;
  }

  function renderProfilePage(fetchImpl: typeof fetch, initialLocale: 'en' | 'fr' = 'en') {
    return render(
      <ThemeProvider initialTheme="light">
        <I18nProvider initialLocale={initialLocale}>
          <MemoryRouter initialEntries={['/profile']}>
            <AuthProvider
              apiBaseUrl="/api"
              fetchImpl={fetchImpl}
              skipInitialRefresh
              initialUser={MOCK_USER}
              initialAccessToken="tok_valid"
            >
              <Routes>
                <Route path="/profile" element={<SettingsPage />} />
              </Routes>
            </AuthProvider>
          </MemoryRouter>
        </I18nProvider>
      </ThemeProvider>,
    );
  }

  it('loads and saves Professional Summary, Experience, Education, Skills autocomplete, and Career Preferences', async () => {
    const fetchImpl = createProfileFetchMock();
    renderProfilePage(fetchImpl);

    await waitFor(() => {
      expect(screen.getByTestId('experience-item-exp_1')).toBeTruthy();
      expect(screen.getByTestId('education-item-edu_1')).toBeTruthy();
      expect(screen.getByTestId('skill-pill-usk_1').textContent).toContain(
        'TypeScript',
      );
      expect(screen.getByTestId('skill-pill-usk_1').textContent).toContain(
        'Expert',
      );
    });

    // Validate URL error then save profile cleanly
    fireEvent.change(screen.getByLabelText('Portfolio / Website URL'), {
      target: { value: 'not-a-valid-url' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Profile' }));
    expect(screen.getByRole('alert').textContent).toContain('valid URL');

    fireEvent.change(screen.getByLabelText('Portfolio / Website URL'), {
      target: { value: 'https://elena.dev' },
    });
    fireEvent.change(screen.getByLabelText('Professional Summary'), {
      target: { value: 'Updated Staff Product Engineer summary.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Profile' }));
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain(
        'Profile details saved',
      );
    });

    // Add a new Experience via + Add Entry modal (including date validation)
    fireEvent.click(screen.getByRole('button', { name: '+ Add Entry' }));
    fireEvent.change(screen.getByLabelText('Job Title'), {
      target: { value: 'Principal Engineer' },
    });
    fireEvent.change(screen.getByLabelText('Company'), {
      target: { value: 'Linear' },
    });
    fireEvent.change(screen.getByLabelText('Start Date'), {
      target: { value: '2024-01-01' },
    });
    fireEvent.change(screen.getByLabelText('End Date'), {
      target: { value: '2023-01-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Entry' }));
    expect(screen.getByRole('alert').textContent).toContain(
      'End date must be on or after start date',
    );

    fireEvent.click(screen.getByLabelText('I currently work here'));
    fireEvent.click(screen.getByRole('button', { name: 'Save Entry' }));
    await waitFor(() => {
      expect(screen.getByText(/Principal Engineer · Linear/)).toBeTruthy();
    });

    // Edit & Delete existing Experience
    fireEvent.click(
      screen.getByRole('button', { name: 'Edit Senior Frontend Engineer' }),
    );
    fireEvent.change(screen.getByLabelText('Job Title'), {
      target: { value: 'Staff Frontend Engineer' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Entry' }));
    await waitFor(() => {
      expect(screen.getByText(/Staff Frontend Engineer · Vercel/)).toBeTruthy();
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete Staff Frontend Engineer' }),
    );
    await waitFor(() => {
      expect(screen.queryByTestId('experience-item-exp_1')).toBeNull();
    });

    // Add, Edit, and Delete Education via + Add Entry -> Education tab
    fireEvent.click(screen.getByRole('button', { name: '+ Add Entry' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Education' }));
    fireEvent.change(screen.getByLabelText('Institution or Issuer'), {
      target: { value: 'Polytechnique Montreal' },
    });
    fireEvent.change(screen.getByLabelText('Degree or Certification'), {
      target: { value: 'M.Sc. Computer Science' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Entry' }));
    await waitFor(() => {
      expect(screen.getByText(/Polytechnique Montreal/)).toBeTruthy();
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Edit McGill University' }),
    );
    fireEvent.change(screen.getByLabelText('Degree or Certification'), {
      target: { value: 'B.Eng. Honours' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Entry' }));
    await waitFor(() => {
      expect(screen.getByText(/B.Eng. Honours/)).toBeTruthy();
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete McGill University' }),
    );
    await waitFor(() => {
      expect(screen.queryByTestId('education-item-edu_1')).toBeNull();
    });

    // Add Skill using normalized catalog autocomplete + Edit proficiency + Delete
    fireEvent.click(screen.getByRole('button', { name: '+ Add Entry' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Skill' }));
    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'GraphQL' })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('option', { name: 'GraphQL' }));
    fireEvent.change(screen.getByLabelText('Proficiency Level'), {
      target: { value: 'advanced' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Entry' }));
    await waitFor(() => {
      expect(screen.getByText('GraphQL')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Edit TypeScript' }));
    fireEvent.change(screen.getByLabelText('Proficiency Level'), {
      target: { value: 'advanced' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Entry' }));
    await waitFor(() => {
      expect(screen.getByTestId('skill-pill-usk_1').textContent).toContain(
        'Advanced',
      );
    });
    fireEvent.click(screen.getByRole('button', { name: 'Delete TypeScript' }));
    await waitFor(() => {
      expect(screen.queryByTestId('skill-pill-usk_1')).toBeNull();
    });

    // Career Preferences salary validation + Save Preferences + Save Changes banner action
    fireEvent.change(screen.getByLabelText('Minimum Salary (optional)'), {
      target: { value: '250000' },
    });
    fireEvent.change(screen.getByLabelText('Maximum Salary (optional)'), {
      target: { value: '150000' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Save Career Preferences' }),
    );
    expect(screen.getByRole('alert').textContent).toContain('Maximum salary');

    fireEvent.change(screen.getByLabelText('Maximum Salary (optional)'), {
      target: { value: '280000' },
    });
    fireEvent.change(screen.getByLabelText('Target Job Titles'), {
      target: { value: 'Staff Product Engineer, Principal Frontend Engineer' },
    });
    fireEvent.change(screen.getByLabelText('Work Arrangement'), {
      target: { value: 'hybrid' },
    });
    fireEvent.change(screen.getByLabelText('Target Seniority Level'), {
      target: { value: 'principal' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Save Career Preferences' }),
    );
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain(
        'Career preferences saved',
      );
    });

    // Top banner Save Changes saves both Profile and Career Preferences together
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain(
        'Profile and career preferences saved',
      );
    });
  });

  it('renders localized French labels, proficiency levels, and work modes cleanly', async () => {
    const fetchImpl = createProfileFetchMock();
    renderProfilePage(fetchImpl, 'fr');

    await waitFor(() => {
      expect(screen.getByText('Résumé professionnel et coordonnées')).toBeTruthy();
      expect(screen.getByText('Expérience, formation et compétences')).toBeTruthy();
      expect(screen.getByText('Préférences de carrière')).toBeTruthy();
      expect(screen.getByTestId('skill-pill-usk_1').textContent).toContain(
        'Expert',
      );
    });
  });
});
