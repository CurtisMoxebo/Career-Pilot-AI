import {
  SENIORITY_LEVELS,
  WORK_MODES,
  type Locale,
  type SeniorityLevel,
  type WorkMode,
} from '@careerpilot/shared';
import type { FormEvent } from 'react';
import { Button } from '../../components/ui/Button.js';
import { Card } from '../../components/ui/Card.js';
import { Input } from '../../components/ui/Input.js';
import { Select } from '../../components/ui/Select.js';
import { LOCALE_OPTIONS, type TranslationKey } from '../../i18n/messages.js';
import { useI18n } from '../../providers/i18n-provider.js';

export interface CareerPreferencesFormState {
  readonly targetRolesInput: string;
  readonly preferredLocationsInput: string;
  readonly workMode: WorkMode | '';
  readonly seniorityLevel: SeniorityLevel | '';
  readonly minSalary: string;
  readonly maxSalary: string;
  readonly currency: string;
  readonly includeRemoteWorldwide: boolean;
}

export interface CareerPreferencesCardProps {
  readonly state: CareerPreferencesFormState;
  readonly locale: Locale;
  readonly saving: boolean;
  readonly validationError: string | null;
  readonly onChange: (patch: Partial<CareerPreferencesFormState>) => void;
  readonly onLocaleChange: (nextLocale: Locale) => void;
  readonly onSubmit: (event: FormEvent) => void;
}

export function CareerPreferencesCard({
  state,
  locale,
  saving,
  validationError,
  onChange,
  onLocaleChange,
  onSubmit,
}: CareerPreferencesCardProps) {
  const { t } = useI18n();

  const workModeOptions = [
    { value: '', label: t('profile.workModeAny') },
    ...WORK_MODES.map((mode) => ({
      value: mode,
      label: t(`profile.workMode.${mode}` as TranslationKey),
    })),
  ];

  const seniorityOptions = [
    { value: '', label: t('profile.seniorityAny') },
    ...SENIORITY_LEVELS.map((level) => ({
      value: level,
      label: t(`profile.seniority.${level}` as TranslationKey),
    })),
  ];

  return (
    <Card title={t('profile.careerPreferencesTitle')}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {validationError ? (
          <div
            role="alert"
            className="rounded-[6px] border border-error bg-error-container px-3 py-2 text-xs text-on-error-container"
          >
            {validationError}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            label={t('profile.targetRolesLabel')}
            placeholder={t('profile.targetRolesPlaceholder')}
            hint={t('profile.targetRolesHint')}
            value={state.targetRolesInput}
            onChange={(e) => onChange({ targetRolesInput: e.target.value })}
          />
          <Input
            label={t('profile.preferredLocationsLabel')}
            placeholder={t('profile.preferredLocationsPlaceholder')}
            hint={t('profile.preferredLocationsHint')}
            value={state.preferredLocationsInput}
            onChange={(e) =>
              onChange({ preferredLocationsInput: e.target.value })
            }
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Select
            label={t('profile.workModeLabel')}
            value={state.workMode}
            onChange={(e) =>
              onChange({ workMode: e.target.value as WorkMode | '' })
            }
            options={workModeOptions}
          />
          <Select
            label={t('profile.seniorityLabel')}
            value={state.seniorityLevel}
            onChange={(e) =>
              onChange({
                seniorityLevel: e.target.value as SeniorityLevel | '',
              })
            }
            options={seniorityOptions}
          />
        </div>

        <Select
          label={t('settings.languageLabel')}
          value={locale}
          onChange={(e) => onLocaleChange(e.target.value as Locale)}
          options={LOCALE_OPTIONS.map((opt) => ({
            value: opt.code,
            label: `${opt.flag} ${opt.label} (${opt.shortLabel})`,
          }))}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input
            label={t('profile.minSalaryLabel')}
            type="number"
            min={0}
            value={state.minSalary}
            onChange={(e) => onChange({ minSalary: e.target.value })}
          />
          <Input
            label={t('profile.maxSalaryLabel')}
            type="number"
            min={0}
            value={state.maxSalary}
            onChange={(e) => onChange({ maxSalary: e.target.value })}
          />
          <Input
            label={t('profile.currencyLabel')}
            maxLength={8}
            placeholder="CAD"
            value={state.currency}
            onChange={(e) => onChange({ currency: e.target.value })}
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-on-surface">
          <input
            type="checkbox"
            checked={state.includeRemoteWorldwide}
            onChange={(e) =>
              onChange({ includeRemoteWorldwide: e.target.checked })
            }
            className="h-4 w-4 rounded-[4px] border-outline-variant accent-primary"
          />
          {t('profile.remoteWorldwideLabel')}
        </label>

        <div className="flex justify-end">
          <Button type="submit" variant="primary" size="sm" loading={saving}>
            {t('profile.savePreferences')}
          </Button>
        </div>
      </form>
    </Card>
  );
}
