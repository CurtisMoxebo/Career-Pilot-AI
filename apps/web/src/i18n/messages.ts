import type { Locale } from '@careerpilot/shared';

export const MESSAGES = {
  en: {
    'app.name': 'CareerPilot AI',
    'app.tagline': 'Turn your experience into targeted applications.',
    'nav.dashboard': 'Dashboard',
    'nav.home': 'Home',
    'nav.jobs': 'Job Discovery',
    'nav.jobsShort': 'Jobs',
    'nav.resumes': 'Resumes',
    'nav.applications': 'Applications',
    'nav.pipelineShort': 'Pipeline',
    'nav.interviewPrep': 'Interview Prep',
    'nav.careerCoach': 'AI Career Coach',
    'nav.coachShort': 'Coach',
    'nav.profileSettings': 'Profile & Settings',
    'nav.more': 'More',
    'header.notifications': 'Notifications',
    'header.language': 'Language',
    'header.toggleTheme': 'Toggle theme',
    'header.switchToDark': 'Switch to dark mode',
    'header.switchToLight': 'Switch to light mode',
    'common.close': 'Close',
    'common.workspace': 'Workspace',
    'error.INTERNAL_SERVER_ERROR': 'An unexpected error occurred.',
    'error.VALIDATION_ERROR': 'Please check the highlighted fields.',
    'error.AUTH_INVALID_CREDENTIALS': 'Invalid email or password.',
    'error.AUTH_UNAUTHORIZED': 'Please sign in to continue.',
    'error.NOT_FOUND': 'The requested resource was not found.',
    'error.RATE_LIMIT_EXCEEDED': 'Too many requests. Please try again shortly.',
  },
  fr: {
    'app.name': 'CareerPilot AI',
    'app.tagline': 'Transformez votre expérience en candidatures ciblées.',
    'nav.dashboard': 'Tableau de bord',
    'nav.home': 'Accueil',
    'nav.jobs': 'Offres d’emploi',
    'nav.jobsShort': 'Offres',
    'nav.resumes': 'CV',
    'nav.applications': 'Candidatures',
    'nav.pipelineShort': 'Suivi',
    'nav.interviewPrep': 'Préparation entrevue',
    'nav.careerCoach': 'Coach carrière IA',
    'nav.coachShort': 'Coach',
    'nav.profileSettings': 'Profil et paramètres',
    'nav.more': 'Plus',
    'header.notifications': 'Notifications',
    'header.language': 'Langue',
    'header.toggleTheme': 'Changer le thème',
    'header.switchToDark': 'Passer en mode sombre',
    'header.switchToLight': 'Passer en mode clair',
    'common.close': 'Fermer',
    'common.workspace': 'Espace de travail',
    'error.INTERNAL_SERVER_ERROR': 'Une erreur inattendue est survenue.',
    'error.VALIDATION_ERROR': 'Veuillez vérifier les champs indiqués.',
    'error.AUTH_INVALID_CREDENTIALS': 'Courriel ou mot de passe invalide.',
    'error.AUTH_UNAUTHORIZED': 'Veuillez vous connecter pour continuer.',
    'error.NOT_FOUND': 'La ressource demandée est introuvable.',
    'error.RATE_LIMIT_EXCEEDED': 'Trop de requêtes. Veuillez réessayer sous peu.',
  },
} as const satisfies Record<Locale, Record<string, string>>;

export type TranslationKey = keyof (typeof MESSAGES)['en'];

export const LOCALE_OPTIONS: ReadonlyArray<{
  readonly code: Locale;
  readonly shortLabel: string;
  readonly label: string;
  readonly flag: string;
}> = [
  { code: 'en', shortLabel: 'EN', label: 'English (EN)', flag: '🇺🇸' },
  { code: 'fr', shortLabel: 'FR', label: 'Français (FR)', flag: '🇫🇷' },
];
