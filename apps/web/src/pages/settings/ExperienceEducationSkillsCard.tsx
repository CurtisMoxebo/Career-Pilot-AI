import {
  SKILL_PROFICIENCY_LEVELS,
  type SkillProficiencyLevel,
} from '@careerpilot/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button.js';
import { Card } from '../../components/ui/Card.js';
import { Input } from '../../components/ui/Input.js';
import { Modal } from '../../components/ui/Modal.js';
import { Select } from '../../components/ui/Select.js';
import { Tabs } from '../../components/ui/Tabs.js';
import { Textarea } from '../../components/ui/Textarea.js';
import type { TranslationKey } from '../../i18n/messages.js';
import type { ApiClient } from '../../lib/api-client.js';
import { useI18n } from '../../providers/i18n-provider.js';
import {
  formatYearRange,
  toDateInputValue,
  type EducationData,
  type ExperienceData,
  type SkillCatalogItem,
  type UserSkillData,
} from './profile-types.js';

type EntryTab = 'experience' | 'education' | 'skill';

export interface ExperienceEducationSkillsCardProps {
  readonly apiClient: ApiClient;
  readonly experiences: readonly ExperienceData[];
  readonly educations: readonly EducationData[];
  readonly skills: readonly UserSkillData[];
  readonly onExperiencesChange: (next: readonly ExperienceData[]) => void;
  readonly onEducationsChange: (next: readonly EducationData[]) => void;
  readonly onSkillsChange: (next: readonly UserSkillData[]) => void;
  readonly onSuccess: (message: string) => void;
  readonly onError: (error: unknown) => void;
  readonly resolveError: (error: unknown) => string;
}

export function ExperienceEducationSkillsCard({
  apiClient,
  experiences,
  educations,
  skills,
  onExperiencesChange,
  onEducationsChange,
  onSkillsChange,
  onSuccess,
  onError,
  resolveError,
}: ExperienceEducationSkillsCardProps) {
  const { t } = useI18n();

  const [modalOpen, setModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<EntryTab>('experience');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Experience form fields
  const [company, setCompany] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [expLocation, setExpLocation] = useState('');
  const [expStartDate, setExpStartDate] = useState('');
  const [expEndDate, setExpEndDate] = useState('');
  const [isCurrent, setIsCurrent] = useState(false);
  const [expDescription, setExpDescription] = useState('');

  // Education form fields
  const [institution, setInstitution] = useState('');
  const [degree, setDegree] = useState('');
  const [fieldOfStudy, setFieldOfStudy] = useState('');
  const [eduStartDate, setEduStartDate] = useState('');
  const [eduEndDate, setEduEndDate] = useState('');
  const [eduDescription, setEduDescription] = useState('');

  // Skill form fields + catalog autocomplete
  const [skillName, setSkillName] = useState('');
  const [proficiencyLevel, setProficiencyLevel] =
    useState<SkillProficiencyLevel>('intermediate');
  const [skillEvidence, setSkillEvidence] = useState('');
  const [catalogSuggestions, setCatalogSuggestions] = useState<
    readonly SkillCatalogItem[]
  >([]);

  useEffect(() => {
    if (!modalOpen || activeTab !== 'skill' || editingId) {
      setCatalogSuggestions([]);
      return;
    }
    let active = true;
    const query = encodeURIComponent(skillName.trim());
    void apiClient
      .get<SkillCatalogItem[]>(`/profile/skills/catalog?q=${query}&limit=8`)
      .then((items) => {
        if (!active) return;
        setCatalogSuggestions(Array.isArray(items) ? items : []);
      })
      .catch(() => {
        if (active) setCatalogSuggestions([]);
      });
    return () => {
      active = false;
    };
  }, [apiClient, modalOpen, activeTab, editingId, skillName]);

  const resetForms = () => {
    setEditingId(null);
    setModalError(null);
    setCompany('');
    setRoleTitle('');
    setExpLocation('');
    setExpStartDate('');
    setExpEndDate('');
    setIsCurrent(false);
    setExpDescription('');
    setInstitution('');
    setDegree('');
    setFieldOfStudy('');
    setEduStartDate('');
    setEduEndDate('');
    setEduDescription('');
    setSkillName('');
    setProficiencyLevel('intermediate');
    setSkillEvidence('');
  };

  const openAddModal = (tab: EntryTab = 'experience') => {
    resetForms();
    setActiveTab(tab);
    setModalOpen(true);
  };

  const openEditExperience = (exp: ExperienceData) => {
    resetForms();
    setActiveTab('experience');
    setEditingId(exp.id);
    setCompany(exp.company);
    setRoleTitle(exp.title);
    setExpLocation(exp.location ?? '');
    setExpStartDate(toDateInputValue(exp.startDate));
    setExpEndDate(toDateInputValue(exp.endDate));
    setIsCurrent(exp.isCurrent);
    setExpDescription(exp.description ?? '');
    setModalOpen(true);
  };

  const openEditEducation = (edu: EducationData) => {
    resetForms();
    setActiveTab('education');
    setEditingId(edu.id);
    setInstitution(edu.institution);
    setDegree(edu.degree);
    setFieldOfStudy(edu.fieldOfStudy ?? '');
    setEduStartDate(toDateInputValue(edu.startDate));
    setEduEndDate(toDateInputValue(edu.endDate));
    setEduDescription(edu.description ?? '');
    setModalOpen(true);
  };

  const openEditSkill = (skill: UserSkillData) => {
    resetForms();
    setActiveTab('skill');
    setEditingId(skill.id);
    setSkillName(skill.skillName);
    setProficiencyLevel(skill.proficiencyLevel);
    setSkillEvidence(skill.evidence ?? '');
    setModalOpen(true);
  };

  const handleSaveExperience = async (event: FormEvent) => {
    event.preventDefault();
    setModalError(null);
    if (!company.trim() || !roleTitle.trim() || !expStartDate) {
      setModalError(t('profile.requiredFieldsError'));
      return;
    }
    if (!isCurrent && expEndDate && Date.parse(expEndDate) < Date.parse(expStartDate)) {
      setModalError(t('profile.dateOrderError'));
      return;
    }

    setSaving(true);
    const payload = {
      company: company.trim(),
      title: roleTitle.trim(),
      location: expLocation.trim() || null,
      startDate: expStartDate,
      endDate: isCurrent || !expEndDate ? null : expEndDate,
      isCurrent,
      description: expDescription.trim() || null,
    };
    try {
      if (editingId) {
        const updated = await apiClient.put<ExperienceData>(
          `/profile/experiences/${editingId}`,
          payload,
        );
        onExperiencesChange(
          experiences.map((item) => (item.id === editingId ? updated : item)),
        );
      } else {
        const created = await apiClient.post<ExperienceData>(
          '/profile/experiences',
          payload,
        );
        onExperiencesChange([created, ...experiences]);
      }
      setModalOpen(false);
      onSuccess(t('profile.experienceSaved'));
    } catch (error) {
      setModalError(resolveError(error));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExperience = async (id: string) => {
    try {
      await apiClient.delete(`/profile/experiences/${id}`);
      onExperiencesChange(experiences.filter((item) => item.id !== id));
      onSuccess(t('profile.experienceDeleted'));
    } catch (error) {
      onError(error);
    }
  };

  const handleSaveEducation = async (event: FormEvent) => {
    event.preventDefault();
    setModalError(null);
    if (!institution.trim() || !degree.trim()) {
      setModalError(t('profile.requiredFieldsError'));
      return;
    }
    if (
      eduStartDate &&
      eduEndDate &&
      Date.parse(eduEndDate) < Date.parse(eduStartDate)
    ) {
      setModalError(t('profile.dateOrderError'));
      return;
    }

    setSaving(true);
    const payload = {
      institution: institution.trim(),
      degree: degree.trim(),
      fieldOfStudy: fieldOfStudy.trim() || null,
      startDate: eduStartDate || null,
      endDate: eduEndDate || null,
      description: eduDescription.trim() || null,
    };
    try {
      if (editingId) {
        const updated = await apiClient.put<EducationData>(
          `/profile/educations/${editingId}`,
          payload,
        );
        onEducationsChange(
          educations.map((item) => (item.id === editingId ? updated : item)),
        );
      } else {
        const created = await apiClient.post<EducationData>(
          '/profile/educations',
          payload,
        );
        onEducationsChange([created, ...educations]);
      }
      setModalOpen(false);
      onSuccess(t('profile.educationSaved'));
    } catch (error) {
      setModalError(resolveError(error));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEducation = async (id: string) => {
    try {
      await apiClient.delete(`/profile/educations/${id}`);
      onEducationsChange(educations.filter((item) => item.id !== id));
      onSuccess(t('profile.educationDeleted'));
    } catch (error) {
      onError(error);
    }
  };

  const handleSaveSkill = async (event: FormEvent) => {
    event.preventDefault();
    setModalError(null);
    if (!editingId && !skillName.trim()) {
      setModalError(t('profile.requiredFieldsError'));
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        const updated = await apiClient.put<UserSkillData>(
          `/profile/skills/${editingId}`,
          {
            proficiencyLevel,
            evidence: skillEvidence.trim() || null,
          },
        );
        onSkillsChange(
          skills.map((item) => (item.id === editingId ? updated : item)),
        );
      } else {
        const created = await apiClient.post<UserSkillData>('/profile/skills', {
          skillName: skillName.trim(),
          proficiencyLevel,
          evidence: skillEvidence.trim() || null,
        });
        onSkillsChange([created, ...skills]);
      }
      setModalOpen(false);
      onSuccess(t('profile.skillSaved'));
    } catch (error) {
      setModalError(resolveError(error));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSkill = async (id: string) => {
    try {
      await apiClient.delete(`/profile/skills/${id}`);
      onSkillsChange(skills.filter((item) => item.id !== id));
      onSuccess(t('profile.skillDeleted'));
    } catch (error) {
      onError(error);
    }
  };

  const modalTitle = editingId
    ? activeTab === 'experience'
      ? t('profile.editExperienceModalTitle')
      : activeTab === 'education'
        ? t('profile.editEducationModalTitle')
        : t('profile.editSkillModalTitle')
    : t('profile.addEntryModalTitle');

  const proficiencyOptions = SKILL_PROFICIENCY_LEVELS.map((level) => ({
    value: level,
    label: t(`profile.proficiency.${level}` as TranslationKey),
  }));

  const existingNormalizedSkills = new Set(
    skills.map((item) => item.normalizedName),
  );
  const visibleSuggestions = catalogSuggestions.filter(
    (item) => !existingNormalizedSkills.has(item.normalizedName),
  );

  return (
    <Card
      title={t('profile.experienceEducationSkillsTitle')}
      action={
        <Button
          variant="outline"
          size="sm"
          onClick={() => openAddModal('experience')}
        >
          {t('profile.addEntryButton')}
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Work Experience Column */}
          <div className="flex flex-col gap-3">
            {experiences.length === 0 ? (
              <div className="rounded-[8px] border border-dashed border-outline-variant bg-surface-low/50 p-4">
                <p className="text-xs font-semibold text-primary">
                  {t('profile.workExperienceHeading')}
                </p>
                <p className="mt-1 text-xs text-on-surface-variant">
                  {t('profile.noExperiences')}
                </p>
              </div>
            ) : (
              experiences.map((exp) => {
                const range = formatYearRange(
                  exp.startDate,
                  exp.endDate,
                  exp.isCurrent,
                  t('profile.present'),
                );
                const metaParts = [range, exp.location, exp.description].filter(
                  Boolean,
                );
                return (
                  <div
                    key={exp.id}
                    data-testid={`experience-item-${exp.id}`}
                    className="rounded-[8px] border border-outline-variant bg-surface-field p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-primary">
                        {t('profile.workExperienceHeading')}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditExperience(exp)}
                          aria-label={`${t('profile.edit')} ${exp.title}`}
                          className="cursor-pointer text-xs font-semibold text-on-surface-variant hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                        >
                          {t('profile.edit')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteExperience(exp.id)}
                          aria-label={`${t('profile.delete')} ${exp.title}`}
                          className="cursor-pointer text-xs font-semibold text-on-surface-variant hover:text-error focus-visible:outline-2 focus-visible:outline-primary"
                        >
                          {t('profile.delete')}
                        </button>
                      </div>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-on-surface">
                      {exp.title} · {exp.company}
                    </p>
                    {metaParts.length > 0 ? (
                      <p className="mt-1 line-clamp-2 text-xs text-on-surface-variant">
                        {metaParts.join(' · ')}
                      </p>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>

          {/* Education & Certifications Column */}
          <div className="flex flex-col gap-3">
            {educations.length === 0 ? (
              <div className="rounded-[8px] border border-dashed border-outline-variant bg-surface-low/50 p-4">
                <p className="text-xs font-semibold text-primary">
                  {t('profile.educationHeading')}
                </p>
                <p className="mt-1 text-xs text-on-surface-variant">
                  {t('profile.noEducations')}
                </p>
              </div>
            ) : (
              educations.map((edu) => {
                const range = formatYearRange(
                  edu.startDate,
                  edu.endDate,
                  false,
                  t('profile.present'),
                );
                const degreeText = edu.fieldOfStudy
                  ? `${edu.degree} ${edu.fieldOfStudy}`
                  : edu.degree;
                const metaParts = [range, edu.description].filter(Boolean);
                return (
                  <div
                    key={edu.id}
                    data-testid={`education-item-${edu.id}`}
                    className="rounded-[8px] border border-outline-variant bg-surface-field p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-primary">
                        {t('profile.educationHeading')}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditEducation(edu)}
                          aria-label={`${t('profile.edit')} ${edu.institution}`}
                          className="cursor-pointer text-xs font-semibold text-on-surface-variant hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                        >
                          {t('profile.edit')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteEducation(edu.id)}
                          aria-label={`${t('profile.delete')} ${edu.institution}`}
                          className="cursor-pointer text-xs font-semibold text-on-surface-variant hover:text-error focus-visible:outline-2 focus-visible:outline-primary"
                        >
                          {t('profile.delete')}
                        </button>
                      </div>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-on-surface">
                      {degreeText} · {edu.institution}
                    </p>
                    {metaParts.length > 0 ? (
                      <p className="mt-1 line-clamp-2 text-xs text-on-surface-variant">
                        {metaParts.join(' · ')}
                      </p>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Skills Pill Bar (matches mockup bottom row) */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {skills.length === 0 ? (
            <p className="text-xs text-on-surface-variant">
              {t('profile.noSkills')}
            </p>
          ) : (
            skills.map((skill) => {
              const levelLabel = t(
                `profile.proficiency.${skill.proficiencyLevel}` as TranslationKey,
              );
              return (
                <div
                  key={skill.id}
                  data-testid={`skill-pill-${skill.id}`}
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-outline-variant bg-surface-low px-3 py-1.5 font-mono text-xs text-on-surface"
                >
                  <button
                    type="button"
                    onClick={() => openEditSkill(skill)}
                    aria-label={`${t('profile.edit')} ${skill.skillName}`}
                    className="cursor-pointer text-left hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <span>{skill.skillName}</span>
                    <span className="mx-1.5 text-outline" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-on-surface-variant">{levelLabel}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteSkill(skill.id)}
                    aria-label={`${t('profile.delete')} ${skill.skillName}`}
                    className="ml-1 cursor-pointer rounded px-1 text-on-surface-variant hover:text-error focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    ×
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Add / Edit Entry Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={modalTitle}
        closeLabel={t('common.close')}
      >
        <div className="flex flex-col gap-4">
          {!editingId ? (
            <Tabs<EntryTab>
              ariaLabel={t('profile.entryTypeTabsLabel')}
              value={activeTab}
              onChange={(next) => {
                setActiveTab(next);
                setModalError(null);
              }}
              items={[
                { value: 'experience', label: t('profile.tabExperience') },
                { value: 'education', label: t('profile.tabEducation') },
                { value: 'skill', label: t('profile.tabSkill') },
              ]}
            />
          ) : null}

          {modalError ? (
            <div
              role="alert"
              className="rounded-[6px] border border-error bg-error-container px-3 py-2 text-xs text-on-error-container"
            >
              {modalError}
            </div>
          ) : null}

          {activeTab === 'experience' ? (
            <form
              onSubmit={(e) => void handleSaveExperience(e)}
              className="flex flex-col gap-3"
              noValidate
            >
              <Input
                label={t('profile.roleTitleLabel')}
                placeholder={t('profile.roleTitlePlaceholder')}
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                required
              />
              <Input
                label={t('profile.companyLabel')}
                placeholder={t('profile.companyPlaceholder')}
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                required
              />
              <Input
                label={t('profile.locationLabel')}
                placeholder={t('profile.locationPlaceholder')}
                value={expLocation}
                onChange={(e) => setExpLocation(e.target.value)}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label={t('profile.startDateLabel')}
                  type="date"
                  value={expStartDate}
                  onChange={(e) => setExpStartDate(e.target.value)}
                  required
                />
                <Input
                  label={t('profile.endDateLabel')}
                  type="date"
                  value={isCurrent ? '' : expEndDate}
                  disabled={isCurrent}
                  onChange={(e) => setExpEndDate(e.target.value)}
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-on-surface">
                <input
                  type="checkbox"
                  checked={isCurrent}
                  onChange={(e) => setIsCurrent(e.target.checked)}
                  className="h-4 w-4 rounded-[4px] border-outline-variant accent-primary"
                />
                {t('profile.currentRoleLabel')}
              </label>
              <Textarea
                label={t('profile.descriptionLabel')}
                placeholder={t('profile.descriptionPlaceholder')}
                rows={3}
                value={expDescription}
                onChange={(e) => setExpDescription(e.target.value)}
              />
              <div className="mt-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                >
                  {t('profile.cancel')}
                </Button>
                <Button type="submit" variant="primary" loading={saving}>
                  {t('profile.saveEntry')}
                </Button>
              </div>
            </form>
          ) : null}

          {activeTab === 'education' ? (
            <form
              onSubmit={(e) => void handleSaveEducation(e)}
              className="flex flex-col gap-3"
              noValidate
            >
              <Input
                label={t('profile.institutionLabel')}
                placeholder={t('profile.institutionPlaceholder')}
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                required
              />
              <Input
                label={t('profile.degreeLabel')}
                placeholder={t('profile.degreePlaceholder')}
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                required
              />
              <Input
                label={t('profile.fieldOfStudyLabel')}
                placeholder={t('profile.fieldOfStudyPlaceholder')}
                value={fieldOfStudy}
                onChange={(e) => setFieldOfStudy(e.target.value)}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label={t('profile.startDateLabel')}
                  type="date"
                  value={eduStartDate}
                  onChange={(e) => setEduStartDate(e.target.value)}
                />
                <Input
                  label={t('profile.endDateLabel')}
                  type="date"
                  value={eduEndDate}
                  onChange={(e) => setEduEndDate(e.target.value)}
                />
              </div>
              <Textarea
                label={t('profile.descriptionLabel')}
                placeholder={t('profile.descriptionPlaceholder')}
                rows={3}
                value={eduDescription}
                onChange={(e) => setEduDescription(e.target.value)}
              />
              <div className="mt-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                >
                  {t('profile.cancel')}
                </Button>
                <Button type="submit" variant="primary" loading={saving}>
                  {t('profile.saveEntry')}
                </Button>
              </div>
            </form>
          ) : null}

          {activeTab === 'skill' ? (
            <form
              onSubmit={(e) => void handleSaveSkill(e)}
              className="flex flex-col gap-3"
              noValidate
            >
              <div className="flex flex-col gap-1.5">
                <Input
                  label={t('profile.skillNameLabel')}
                  placeholder={t('profile.skillNamePlaceholder')}
                  value={skillName}
                  disabled={Boolean(editingId)}
                  onChange={(e) => setSkillName(e.target.value)}
                  required
                />
                {!editingId && visibleSuggestions.length > 0 ? (
                  <div
                    role="listbox"
                    aria-label={t('profile.skillSuggestionsLabel')}
                    className="flex flex-wrap gap-1.5 rounded-[6px] border border-outline-variant bg-surface-low p-2"
                  >
                    {visibleSuggestions.map((suggestion) => (
                      <button
                        key={suggestion.id}
                        type="button"
                        role="option"
                        aria-selected={
                          skillName.trim().toLowerCase() ===
                          suggestion.normalizedName
                        }
                        onClick={() => setSkillName(suggestion.name)}
                        className="cursor-pointer rounded-[4px] border border-outline-variant bg-surface-field px-2 py-1 font-mono text-xs text-on-surface hover:border-primary hover:text-primary"
                      >
                        {suggestion.name}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <Select
                label={t('profile.proficiencyLabel')}
                value={proficiencyLevel}
                onChange={(e) =>
                  setProficiencyLevel(e.target.value as SkillProficiencyLevel)
                }
                options={proficiencyOptions}
              />

              <Input
                label={t('profile.skillEvidenceLabel')}
                placeholder={t('profile.skillEvidencePlaceholder')}
                value={skillEvidence}
                onChange={(e) => setSkillEvidence(e.target.value)}
              />

              <div className="mt-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                >
                  {t('profile.cancel')}
                </Button>
                <Button type="submit" variant="primary" loading={saving}>
                  {t('profile.saveEntry')}
                </Button>
              </div>
            </form>
          ) : null}
        </div>
      </Modal>
    </Card>
  );
}
