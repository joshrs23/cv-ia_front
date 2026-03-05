<script setup lang="ts">
import { v4 as uuid } from 'uuid';

const { $config } = useNuxtApp();

const token = ref<string | null>(null);
const isSaving = ref(false);
const autoSaveEnabled = ref(true);
const apiError = ref('');
const lastSavedSnapshot = ref('');
let autoSaveTimer: ReturnType<typeof setTimeout> | null = null;

const toast = reactive({ visible: false, type: 'success' as 'success' | 'error', message: '' });
const confirmDialogOpen = ref(false);
let confirmDialogResolver: null | ((accepted: boolean) => void) = null;

const profile = reactive<any>({
  linkedin: '', github: '', phone: '', location: '', about: '',
  cvLanguage: 'English',
  skills: [], languages: [], awards: [], projects: [], experiences: [], educations: []
});

const sectionOpen = reactive<Record<string, boolean>>({
  summary: true, contact: true, skills: true, languages: false,
  experience: true, education: false, awards: false, projects: false, import: false
});

const editingSkillIndex = ref<number | null>(null);
const skillDraft = ref('');
const technologyDrafts = reactive<Record<number, string>>({});
const editingTechnology = ref<{ expIndex: number; techIndex: number } | null>(null);
const technologyEditDraft = ref('');
const dragExperienceFrom = ref<number | null>(null);
const dragProjectFrom = ref<number | null>(null);
const selectedCvFile = ref<File | null>(null);
const isImporting = ref(false);

const showToast = (message: string, type: 'success' | 'error' = 'success') => {
  toast.message = message;
  toast.type = type;
  toast.visible = true;
  setTimeout(() => { toast.visible = false; }, 2400);
};

const askDeleteConfirmation = () => new Promise<boolean>((resolve) => {
  confirmDialogResolver = resolve;
  confirmDialogOpen.value = true;
});

const onConfirmDialogYes = () => {
  confirmDialogOpen.value = false;
  if (confirmDialogResolver) confirmDialogResolver(true);
  confirmDialogResolver = null;
};

const onConfirmDialogNo = () => {
  confirmDialogOpen.value = false;
  if (confirmDialogResolver) confirmDialogResolver(false);
  confirmDialogResolver = null;
};

const snapshotProfile = () => JSON.stringify(profile);
const isDirty = computed(() => snapshotProfile() !== lastSavedSnapshot.value);
const saveStatus = computed(() => isSaving.value ? 'Saving...' : (isDirty.value ? 'Unsaved Changes' : 'Saved'));

const contactErrors = computed(() => {
  const errors: Record<string, string> = {};
  const urlRx = /^(https?:\/\/)?([\w-]+\.)+[\w-]{2,}(\/.*)?$/i;
  if (profile.linkedin && !urlRx.test(profile.linkedin)) errors.linkedin = 'Enter a valid LinkedIn URL.';
  if (profile.github && !urlRx.test(profile.github)) errors.github = 'Enter a valid GitHub URL.';
  if (profile.phone && profile.phone.replace(/\D/g, '').length < 7) errors.phone = 'Enter a valid phone number.';
  if ((profile.about || '').trim().length > 0 && (profile.about || '').trim().length < 30) errors.about = 'Summary must be at least 30 characters.';
  return errors;
});

const getExperienceErrors = (exp: any) => {
  const errors: Record<string, string> = {};
  if (!exp.title?.trim()) errors.title = 'Title is required.';
  if (!exp.company?.trim()) errors.company = 'Company is required.';
  if (!exp.startDate) errors.startDate = 'Start date is required.';
  if (!exp.isCurrent && !exp.endDate) errors.endDate = 'End date is required.';
  return errors;
};

const checklist = computed(() => {
  const items = [
    { key: 'contact', label: 'Basic contact info', done: Boolean(profile.location || profile.phone || profile.linkedin || profile.github) },
    { key: 'skills', label: 'At Least 3 Skills', done: (profile.skills?.length || 0) >= 3 },
    { key: 'experience', label: 'At Least 1 Experience', done: (profile.experiences?.length || 0) >= 1 },
    { key: 'education', label: 'At Least 1 Education', done: (profile.educations?.length || 0) >= 1 },
    { key: 'languages', label: 'At Least 1 Language', done: (profile.languages?.length || 0) >= 1 },
    { key: 'projects', label: 'At Least 1 Project', done: (profile.projects?.length || 0) >= 1 },
    { key: 'summary', label: 'Professional summary (>= 30 characters)', done: (profile.about || '').trim().length >= 30 }
  ];
  const completed = items.filter(i => i.done).length;
  return { items, percent: Math.round((completed / items.length) * 100) };
});

const toggleSection = (key: string) => { sectionOpen[key] = !sectionOpen[key]; };
const openSection = (key: string) => {
  sectionOpen[key] = true;
  if (process.client) {
    const el = document.getElementById(`section-${key}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

const persistProfile = async (opts?: { silent?: boolean; toastMessage?: string }) => {
  if (!token.value) throw new Error('No active session');
  isSaving.value = true;
  try {
    await $fetch(`${$config.public.apiBase}/users/update`, {
      method: 'POST', body: profile, headers: { Authorization: `Bearer ${token.value}` }
    });
    if (process.client) {
      const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
      currentUser.cvLanguage = profile.cvLanguage || 'English';
      localStorage.setItem('user', JSON.stringify(currentUser));
    }
    lastSavedSnapshot.value = snapshotProfile();
    apiError.value = '';
    if (!opts?.silent) showToast(opts?.toastMessage || 'Saved correctamente.', 'success');
  } finally { isSaving.value = false; }
};

const scheduleAutoSave = () => {
  if (!autoSaveEnabled.value) return;
  if (autoSaveTimer) clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(async () => {
    if (!isDirty.value || isSaving.value) return;
    try {
      await persistProfile({ silent: true });
      showToast('Saved automatico', 'success');
    } catch (err: any) {
      apiError.value = err?.data?.message || err?.message || 'Auto-save failed';
      showToast('Error de Saved automatico', 'error');
    }
  }, 1200);
};

const loadProfile = async () => {
  if (!token.value) return;
  const res: any = await $fetch(`${$config.public.apiBase}/users/me`, { headers: { Authorization: `Bearer ${token.value}` } });
  if (!res.success) return navigateTo('/login');
  Object.assign(profile, res.user);
  if (!['English', 'Spanish', 'French'].includes(profile.cvLanguage)) {
    profile.cvLanguage = 'English';
  }
  if (process.client) {
    localStorage.setItem('user', JSON.stringify(res.user));
  }
  profile.experiences.forEach((exp: any) => {
    if (exp.startDate) exp.startDate = exp.startDate.slice(0, 10);
    if (exp.endDate) exp.endDate = exp.endDate.slice(0, 10);
    if (!Array.isArray(exp.technologies)) exp.technologies = [];
    if (!Array.isArray(exp.achievements)) exp.achievements = [];
  });
  profile.educations.forEach((edu: any) => { if (edu.year && edu.year.length > 4) edu.year = edu.year.slice(0, 4); });
  profile.awards.forEach((aw: any) => { if (aw.date) aw.date = aw.date.slice(0, 10); });
  profile.projects.forEach((pr: any) => { if (pr.date) pr.date = pr.date.slice(0, 10); });
  lastSavedSnapshot.value = snapshotProfile();
};

const saveProfileAndGoDashboard = async () => {
  if (!token.value) return;
  apiError.value = '';
  try {
    await persistProfile({ toastMessage: 'Profile saved.' });
    navigateTo('/dashboard');
  } catch (err: any) {
    apiError.value = err?.data?.message || err?.message || 'Could not save profile';
    showToast('Save failed', 'error');
  }
};

const addSkill = async (value: string) => {
  const clean = (value || '').trim();
  if (!clean) return;
  profile.skills.push(clean);
  apiError.value = '';
  try {
    await persistProfile({ toastMessage: 'Skill added.' });
  } catch (err: any) {
    profile.skills.pop();
    apiError.value = err?.data?.message || err?.message || 'Could not add skill';
    showToast('Could not add skill', 'error');
  }
};

const handleSkillEnter = async (event: KeyboardEvent) => {
  const input = event.target as HTMLInputElement;
  const value = input.value;
  input.value = '';
  await addSkill(value);
};

const startEditSkill = (index: number) => { editingSkillIndex.value = index; skillDraft.value = profile.skills[index] || ''; };
const cancelEditSkill = () => { editingSkillIndex.value = null; skillDraft.value = ''; };

const saveEditedSkill = async (index: number) => {
  const clean = skillDraft.value.trim();
  if (!clean) { apiError.value = 'Skill cannot be empty.'; return; }
  const previous = profile.skills[index];
  profile.skills[index] = clean;
  editingSkillIndex.value = null;
  skillDraft.value = '';
  try {
    await persistProfile({ toastMessage: 'Skill updated.' });
  } catch (err: any) {
    profile.skills[index] = previous;
    apiError.value = err?.data?.message || err?.message || 'Could not update skill';
    showToast('Could not update skill', 'error');
  }
};

const removeSkill = async (index: number) => {
  if (!(await askDeleteConfirmation())) return;
  const removed = profile.skills[index];
  profile.skills.splice(index, 1);
  try {
    await persistProfile({ toastMessage: 'Skill removed.' });
  } catch (err: any) {
    profile.skills.splice(index, 0, removed);
    apiError.value = err?.data?.message || err?.message || 'Could not remove skill';
    showToast('Could not remove skill', 'error');
  }
};

const addLanguage = () => profile.languages.push({ _id: uuid(), name: '', level: 'B1' });
const removeLanguage = async (index: number) => {
  if (!(await askDeleteConfirmation())) return;
  profile.languages.splice(index, 1);
};

const addExperience = () => profile.experiences.push({
  _id: uuid(), title: '', company: '', startDate: '', endDate: '', description: '',
  location: '', modality: 'On-site', isCurrent: false, technologies: [], achievements: []
});
const removeExperience = async (index: number) => {
  if (!(await askDeleteConfirmation())) return;
  profile.experiences.splice(index, 1);
};

const addEducation = () => profile.educations.push({ _id: uuid(), school: '', degree: '', year: '', location: '' });
const removeEducation = async (index: number) => {
  if (!(await askDeleteConfirmation())) return;
  profile.educations.splice(index, 1);
};

const addAward = () => profile.awards.push({ _id: uuid(), title: '', issuer: '', date: '', details: '' });
const removeAward = async (index: number) => {
  if (!(await askDeleteConfirmation())) return;
  profile.awards.splice(index, 1);
};

const addProject = () => profile.projects.push({ _id: uuid(), name: '', role: '', description: '', technologies: '', date: '' });
const removeProject = async (index: number) => {
  if (!(await askDeleteConfirmation())) return;
  profile.projects.splice(index, 1);
};

const addTechnology = async (expIndex: number) => {
  const clean = (technologyDrafts[expIndex] || '').trim();
  if (!clean) return;
  profile.experiences[expIndex].technologies.push(clean);
  technologyDrafts[expIndex] = '';
  try {
    await persistProfile({ toastMessage: 'Technology added.' });
  } catch (err: any) {
    profile.experiences[expIndex].technologies.pop();
    apiError.value = err?.data?.message || err?.message || 'Could not add technology';
    showToast('Could not add technology', 'error');
  }
};

const startEditTechnology = (expIndex: number, techIndex: number) => {
  editingTechnology.value = { expIndex, techIndex };
  technologyEditDraft.value = profile.experiences[expIndex].technologies[techIndex] || '';
};
const cancelEditTechnology = () => { editingTechnology.value = null; technologyEditDraft.value = ''; };

const saveEditedTechnology = async (expIndex: number, techIndex: number) => {
  const clean = technologyEditDraft.value.trim();
  if (!clean) { apiError.value = 'Technology cannot be empty.'; return; }
  const previous = profile.experiences[expIndex].technologies[techIndex];
  profile.experiences[expIndex].technologies[techIndex] = clean;
  editingTechnology.value = null;
  technologyEditDraft.value = '';
  try {
    await persistProfile({ toastMessage: 'Technology updated.' });
  } catch (err: any) {
    profile.experiences[expIndex].technologies[techIndex] = previous;
    apiError.value = err?.data?.message || err?.message || 'Could not update technology';
    showToast('Could not update technology', 'error');
  }
};

const removeTechnology = async (expIndex: number, techIndex: number) => {
  if (!(await askDeleteConfirmation())) return;
  const removed = profile.experiences[expIndex].technologies[techIndex];
  profile.experiences[expIndex].technologies.splice(techIndex, 1);
  try {
    await persistProfile({ toastMessage: 'Technology removed.' });
  } catch (err: any) {
    profile.experiences[expIndex].technologies.splice(techIndex, 0, removed);
    apiError.value = err?.data?.message || err?.message || 'Could not remove technology';
    showToast('Could not remove technology', 'error');
  }
};

const removeAchievement = async (expIndex: number, achievementIndex: number) => {
  if (!(await askDeleteConfirmation())) return;
  const removed = profile.experiences[expIndex].achievements[achievementIndex];
  profile.experiences[expIndex].achievements.splice(achievementIndex, 1);
  try {
    await persistProfile({ toastMessage: 'Achievement removed.' });
  } catch (err: any) {
    profile.experiences[expIndex].achievements.splice(achievementIndex, 0, removed);
    apiError.value = err?.data?.message || err?.message || 'Could not remove achievement';
    showToast('Could not remove achievement', 'error');
  }
};

const handleCvFileChange = (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0] || null;
  selectedCvFile.value = file;
};

const importCvFile = async () => {
  const file = selectedCvFile.value;
  if (!file || !token.value || isImporting.value) return;
  const name = file.name.toLowerCase();
  const validExt = name.endsWith('.pdf') || name.endsWith('.doc') || name.endsWith('.docx');
  if (!validExt) {
    showToast('Only PDF or Word files are allowed (.pdf, .doc, .docx).', 'error');
    return;
  }
  const formData = new FormData();
  formData.append('cv', file);
  isImporting.value = true;
  try {
    await $fetch(`${$config.public.apiBase}/users/import-cv`, {
      method: 'POST', body: formData, headers: { Authorization: `Bearer ${token.value}` }
    });
    await loadProfile();
    selectedCvFile.value = null;
    showToast('CV imported and merged into profile.');
  } catch (err: any) {
    apiError.value = err?.data?.message || err?.message || 'Could not import CV';
    showToast('Could not import CV', 'error');
  } finally {
    isImporting.value = false;
  }
};

const moveItem = (arr: any[], from: number, to: number) => {
  const clone = arr.slice();
  const [item] = clone.splice(from, 1);
  clone.splice(to, 0, item);
  return clone;
};

const onExperienceDragStart = (index: number) => { dragExperienceFrom.value = index; };
const onProjectDragStart = (index: number) => { dragProjectFrom.value = index; };

const onExperienceDrop = async (toIndex: number) => {
  const fromIndex = dragExperienceFrom.value;
  dragExperienceFrom.value = null;
  if (fromIndex === null || fromIndex === toIndex) return;
  const previous = profile.experiences.slice();
  profile.experiences.splice(0, profile.experiences.length, ...moveItem(profile.experiences, fromIndex, toIndex));
  try {
    await persistProfile({ toastMessage: 'experiences reordenadas.' });
  } catch (err: any) {
    profile.experiences.splice(0, profile.experiences.length, ...previous);
    apiError.value = err?.data?.message || err?.message || 'Could not reorder experiences';
    showToast('Could not reorder', 'error');
  }
};

const onProjectDrop = async (toIndex: number) => {
  const fromIndex = dragProjectFrom.value;
  dragProjectFrom.value = null;
  if (fromIndex === null || fromIndex === toIndex) return;
  const previous = profile.projects.slice();
  profile.projects.splice(0, profile.projects.length, ...moveItem(profile.projects, fromIndex, toIndex));
  try {
    await persistProfile({ toastMessage: 'Projects Reordered.' });
  } catch (err: any) {
    profile.projects.splice(0, profile.projects.length, ...previous);
    apiError.value = err?.data?.message || err?.message || 'Could not reorder projects';
    showToast('Could not reorder', 'error');
  }
};

onMounted(async () => {
  if (!process.client) return;
  token.value = localStorage.getItem('token');
  if (!token.value) return navigateTo('/login');
  try { await loadProfile(); }
  catch (err: any) { apiError.value = err?.data?.message || err?.message || 'Could not load profile'; }
});

watch(profile, () => { scheduleAutoSave(); }, { deep: true });
</script>

<template>
  <div class="profile-page">
    <header class="save-bar">
      <div>
        <h1 class="page-title">Edit Profile</h1>
        <p class="page-subtitle">Complete your information to generate better CVs.</p>
      </div>
      <div class="save-actions">
        <span class="save-state" :class="{ dirty: isDirty }">{{ saveStatus }}</span>
        <label class="autosave-toggle"><input v-model="autoSaveEnabled" type="checkbox" /><span>Autosave</span></label>
        <button class="btn-primary" @click="saveProfileAndGoDashboard">Save and Exit</button>
      </div>
    </header>

    <InlineNotice v-if="apiError" :message="apiError" type="error" />

    <section id="section-summary" class="panel">
      <button class="panel-head" @click="toggleSection('summary')">
        <div><h2>Profile Completion</h2><p>Overall Progress and Actionable Checklist</p></div>
        <span>{{ sectionOpen.summary ? 'Hide' : 'Show' }}</span>
      </button>
      <div v-show="sectionOpen.summary" class="panel-body">
        <div class="progress-wrap">
          <div class="progress-label"><strong>{{ checklist.percent }}%</strong><span>complete</span></div>
          <div class="progress-bar"><div class="progress-fill" :style="{ width: `${checklist.percent}%` }"></div></div>
        </div>
        <div class="checklist">
          <button v-for="item in checklist.items" :key="item.key" class="check-item" :class="{ done: item.done }" @click="openSection(item.key)">
            <span>{{ item.done ? 'Done' : 'Pending' }}</span><strong>{{ item.label }}</strong>
          </button>
        </div>
      </div>
    </section>

    <section id="section-import" class="panel">
      <button class="panel-head" @click="toggleSection('import')"><div><h2>Import CV</h2><p>Upload a PDF or Word file to extract and merge profile information</p></div><span>{{ sectionOpen.import ? 'Hide' : 'Show' }}</span></button>
      <div v-show="sectionOpen.import" class="panel-body">
        <div class="import-row">
          <input
            type="file"
            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            @change="handleCvFileChange"
          />
          <button class="btn-ghost import-btn" :disabled="!selectedCvFile || isImporting" @click="importCvFile">
            <svg v-if="isImporting" class="spinner-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-opacity="0.25" stroke-width="4" />
              <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" stroke-width="4" stroke-linecap="round" />
            </svg>
            <span>{{ isImporting ? 'Importing...' : 'Import' }}</span>
          </button>
        </div>
      </div>
    </section>

    <section id="section-contact" class="panel">
      <button class="panel-head" @click="toggleSection('contact')">
        <div><h2>Contact and Summary</h2><p>Profile Basics</p></div>
        <span>{{ sectionOpen.contact ? 'Hide' : 'Show' }}</span>
      </button>
      <div v-show="sectionOpen.contact" class="panel-body">
        <div class="form-grid">
          <div class="field">
            <label for="name">Name</label>
            <input id="name" v-model="profile.name" class="input" placeholder="Your full name" />
            <small>This name is used in resume and cover letter.</small>
          </div>
          <div class="field">
            <label for="linkedin">LinkedIn</label>
            <input id="linkedin" v-model="profile.linkedin" class="input" placeholder="https://linkedin.com/in/your-profile" />
            <small>Public URL of your professional profile.</small>
            <small v-if="contactErrors.linkedin" class="error-inline">{{ contactErrors.linkedin }}</small>
          </div>
          <div class="field">
            <label for="github">GitHub</label>
            <input id="github" v-model="profile.github" class="input" placeholder="https://github.com/your-username" />
            <small>Main repository or profile URL.</small>
            <small v-if="contactErrors.github" class="error-inline">{{ contactErrors.github }}</small>
          </div>
          <div class="field">
            <label for="phone">Phone</label>
            <input id="phone" v-model="profile.phone" class="input" placeholder="+1 555 555 5555" />
            <small>Include country code if needed.</small>
            <small v-if="contactErrors.phone" class="error-inline">{{ contactErrors.phone }}</small>
          </div>
          <div class="field">
            <label for="location">Location</label>
            <input id="location" v-model="profile.location" class="input" placeholder="City, Country" />
            <small>Example: Montreal, Canada.</small>
          </div>
          <div class="field">
            <label for="cvLanguage">CV Language</label>
            <select id="cvLanguage" v-model="profile.cvLanguage" class="input">
              <option>English</option>
              <option>Spanish</option>
              <option>French</option>
            </select>
            <small>Default language used when generating resume and cover letter.</small>
          </div>
        </div>
        <div class="field">
          <label for="about">Professional summary</label>
          <textarea id="about" v-model="profile.about" class="textarea" placeholder="Describe your experience, focus, and strengths" />
          <small>Ideally 2-4 clear and concise lines.</small>
          <small v-if="contactErrors.about" class="error-inline">{{ contactErrors.about }}</small>
        </div>
      </div>
    </section>

    <section id="section-skills" class="panel">
      <button class="panel-head" @click="toggleSection('skills')">
        <div><h2>Skills</h2><p>Add, Edit, and Remove Skills with Instant Save</p></div>
        <span>{{ sectionOpen.skills ? 'Hide' : 'Show' }}</span>
      </button>
      <div v-show="sectionOpen.skills" class="panel-body">
        <div class="field compact"><label>Add Skill</label><input class="input" placeholder="Type and Press Enter" @keyup.enter="handleSkillEnter" /></div>
        <div class="chip-wrap">
          <span v-for="(skill, index) in profile.skills" :key="index" class="chip">
            <template v-if="editingSkillIndex === index">
              <input v-model="skillDraft" class="chip-input" @keyup.enter="saveEditedSkill(index)" />
              <button class="chip-btn" @click="saveEditedSkill(index)">Save</button>
              <button class="chip-btn" @click="cancelEditSkill">Cancel</button>
            </template>
            <template v-else>
              <span class="chip-text">{{ skill }}</span>
              <button class="chip-btn" @click="startEditSkill(index)">Edit</button>
              <button class="chip-btn danger" @click="removeSkill(index)">&times;</button>
            </template>
          </span>
        </div>
      </div>
    </section>

    <section id="section-languages" class="panel">
      <button class="panel-head" @click="toggleSection('languages')">
        <div><h2>Languages</h2><p>Language Level for International CVs</p></div>
        <span>{{ sectionOpen.languages ? 'Hide' : 'Show' }}</span>
      </button>
      <div v-show="sectionOpen.languages" class="panel-body">
        <div v-if="!profile.languages.length" class="empty-state"><p>No languages added yet.</p><button class="btn-ghost" @click="addLanguage">Add First Language</button></div>
        <div v-for="(lang, i) in profile.languages" :key="lang._id" class="row-card">
          <input v-model="lang.name" class="input" placeholder="Language" />
          <select v-model="lang.level" class="input"><option v-for="lvl in ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'Native']" :key="lvl">{{ lvl }}</option></select>
          <button class="icon-btn danger" @click="removeLanguage(i)">&times;</button>
        </div>
        <button class="btn-ghost" @click="addLanguage">Add Language</button>
      </div>
    </section>

    <section id="section-experience" class="panel">
      <button class="panel-head" @click="toggleSection('experience')">
        <div><h2>Experience</h2><p>Drag to Reorder, Edit Technologies and Achievements by Block</p></div>
        <span>{{ sectionOpen.experience ? 'Hide' : 'Show' }}</span>
      </button>
      <div v-show="sectionOpen.experience" class="panel-body">
        <div v-if="!profile.experiences.length" class="empty-state"><p>No experiences added yet.</p><button class="btn-ghost" @click="addExperience">Add First Experience</button></div>

        <article v-for="(exp, i) in profile.experiences" :key="exp._id" class="card" draggable="true" @dragstart="onExperienceDragStart(i)" @dragover.prevent @drop="onExperienceDrop(i)">
          <div class="card-head"><strong>Experience {{ i + 1 }}</strong><div class="card-actions"><span class="drag-handle">Drag</span><button class="icon-btn danger" @click="removeExperience(i)">&times;</button></div></div>
          <div class="form-grid">
            <div class="field"><label>Title</label><input v-model="exp.title" class="input" placeholder="Frontend Developer" /><small v-if="getExperienceErrors(exp).title" class="error-inline">{{ getExperienceErrors(exp).title }}</small></div>
            <div class="field"><label>Company</label><input v-model="exp.company" class="input" placeholder="Company Name" /><small v-if="getExperienceErrors(exp).company" class="error-inline">{{ getExperienceErrors(exp).company }}</small></div>
            <div class="field"><label>Location</label><input v-model="exp.location" class="input" placeholder="City / Remote" /></div>
            <div class="field"><label>Work Mode</label><select v-model="exp.modality" class="input"><option>On-site</option><option>Remote</option><option>Hybrid</option></select></div>
            <div class="field"><label>Start Date</label><input v-model="exp.startDate" type="date" class="input" /><small v-if="getExperienceErrors(exp).startDate" class="error-inline">{{ getExperienceErrors(exp).startDate }}</small></div>
            <div class="field"><label>End Date</label><input v-if="!exp.isCurrent" v-model="exp.endDate" type="date" class="input" /><input v-else disabled class="input" value="Current" /><small v-if="getExperienceErrors(exp).endDate" class="error-inline">{{ getExperienceErrors(exp).endDate }}</small></div>
          </div>
          <label class="checkbox-row"><input v-model="exp.isCurrent" type="checkbox" />I Currently Work Here</label>
          <div class="field"><label>Description</label><textarea v-model="exp.description" class="textarea" placeholder="Responsibilities and context" /></div>
          <div class="sub-block">
            <h4>Technologies used</h4>
            <input v-model="technologyDrafts[i]" class="input" placeholder="Type a technology and press Enter" @keyup.enter="addTechnology(i)" />
            <div class="chip-wrap">
              <span v-for="(tech, t) in exp.technologies" :key="`tech-${t}`" class="chip">
                <template v-if="editingTechnology && editingTechnology.expIndex === i && editingTechnology.techIndex === t">
                  <input v-model="technologyEditDraft" class="chip-input" @keyup.enter="saveEditedTechnology(i, t)" />
                  <button class="chip-btn" @click="saveEditedTechnology(i, t)">Save</button>
                  <button class="chip-btn" @click="cancelEditTechnology">Cancel</button>
                </template>
                <template v-else>
                  <span class="chip-text">{{ tech }}</span><button class="chip-btn" @click="startEditTechnology(i, t)">Edit</button><button class="chip-btn danger" @click="removeTechnology(i, t)">&times;</button>
                </template>
              </span>
            </div>
          </div>
          <div class="sub-block">
            <h4>Key Achievements</h4>
            <div v-for="(ach, a) in exp.achievements" :key="`ach-${a}`" class="row-card">
              <input v-model="exp.achievements[a]" class="input" placeholder="Example: Increased conversion by 30%" />
              <button class="icon-btn danger" @click="removeAchievement(i, a)">&times;</button>
            </div>
            <button class="btn-ghost" @click="exp.achievements.push('')">Add Achievement</button>
          </div>
        </article>
        <button class="btn-ghost" @click="addExperience">Add Experience</button>
      </div>
    </section>

    <section id="section-education" class="panel">
      <button class="panel-head" @click="toggleSection('education')"><div><h2>Education</h2><p>Main Academic Background</p></div><span>{{ sectionOpen.education ? 'Hide' : 'Show' }}</span></button>
      <div v-show="sectionOpen.education" class="panel-body">
        <div v-for="(edu, i) in profile.educations" :key="edu._id" class="card">
          <div class="card-head"><strong>Education {{ i + 1 }}</strong><button class="icon-btn danger" @click="removeEducation(i)">&times;</button></div>
          <div class="form-grid">
            <div class="field"><label>Institution</label><input v-model="edu.school" class="input" placeholder="University" /></div>
            <div class="field"><label>Degree</label><input v-model="edu.degree" class="input" placeholder="Degree..." /></div>
            <div class="field"><label>Year</label><input v-model="edu.year" class="input" placeholder="2023" /></div>
            <div class="field"><label>Location</label><input v-model="edu.location" class="input" placeholder="City, Country" /></div>
          </div>
        </div>
        <button class="btn-ghost" @click="addEducation">Add Education</button>
      </div>
    </section>

    <section id="section-awards" class="panel">
      <button class="panel-head" @click="toggleSection('awards')"><div><h2>Awards</h2><p>Recognitions and Certifications</p></div><span>{{ sectionOpen.awards ? 'Hide' : 'Show' }}</span></button>
      <div v-show="sectionOpen.awards" class="panel-body">
        <div v-for="(aw, i) in profile.awards" :key="aw._id" class="card">
          <div class="card-head"><strong>Award {{ i + 1 }}</strong><button class="icon-btn danger" @click="removeAward(i)">&times;</button></div>
          <div class="form-grid">
            <div class="field"><label>Title</label><input v-model="aw.title" class="input" placeholder="Award" /></div>
            <div class="field"><label>Issuer</label><input v-model="aw.issuer" class="input" placeholder="Organization" /></div>
            <div class="field"><label>Date</label><input v-model="aw.date" type="date" class="input" /></div>
          </div>
          <div class="field"><label>Details</label><textarea v-model="aw.details" class="textarea" placeholder="Recognition details" /></div>
        </div>
        <button class="btn-ghost" @click="addAward">Add Award</button>
      </div>
    </section>

    <section id="section-projects" class="panel">
      <button class="panel-head" @click="toggleSection('projects')"><div><h2>Projects</h2><p>Professional Portfolio (Draggable)</p></div><span>{{ sectionOpen.projects ? 'Hide' : 'Show' }}</span></button>
      <div v-show="sectionOpen.projects" class="panel-body">
        <div v-if="!profile.projects.length" class="empty-state"><p>No projects added yet.</p><button class="btn-ghost" @click="addProject">Add First Project</button></div>

        <article v-for="(project, i) in profile.projects" :key="project._id" class="card" draggable="true" @dragstart="onProjectDragStart(i)" @dragover.prevent @drop="onProjectDrop(i)">
          <div class="card-head"><strong>Project {{ i + 1 }}</strong><div class="card-actions"><span class="drag-handle">Drag</span><button class="icon-btn danger" @click="removeProject(i)">&times;</button></div></div>
          <div class="form-grid">
            <div class="field"><label>Name</label><input v-model="project.name" class="input" placeholder="Project Name" /></div>
            <div class="field"><label>Date</label><input v-model="project.date" type="date" class="input" /></div>
            <div class="field"><label>Role</label><input v-model="project.role" class="input" placeholder="Project Role" /></div>
            <div class="field"><label>Technologies</label><input v-model="project.technologies" class="input" placeholder="React, Node.js, ..." /></div>
          </div>
          <div class="field"><label>Description</label><textarea v-model="project.description" class="textarea" placeholder="Brief Impact Description" /></div>
        </article>
        <button class="btn-ghost" @click="addProject">Add Project</button>
      </div>
    </section>

    <transition name="fade"><div v-if="toast.visible" class="toast" :class="toast.type">{{ toast.message }}</div></transition>
    <ConfirmDialog
      :open="confirmDialogOpen"
      title="Delete item"
      message="Are you sure? This action cannot be undone."
      confirm-text="Yes, delete"
      cancel-text="No"
      @confirm="onConfirmDialogYes"
      @cancel="onConfirmDialogNo"
    />
  </div>
</template>

<style scoped>
.profile-page { max-width: 1000px; margin: 0 auto; padding-bottom: 4rem; }
.save-bar { position: sticky; top: 4rem; z-index: 30; display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; background: #ffffffeb; backdrop-filter: blur(8px); border: 1px solid #e2e8f0; border-radius: 14px; padding: 0.9rem 1rem; margin-bottom: 1rem; }
.page-title { margin: 0; font-size: 1.35rem; font-weight: 700; color: #0f172a; }
.page-subtitle { margin: 0.2rem 0 0; color: #64748b; font-size: 0.9rem; }
.save-actions { display: flex; align-items: center; gap: 0.7rem; flex-wrap: wrap; }
.save-state { font-size: 0.85rem; color: #475569; background: #f1f5f9; border-radius: 999px; padding: 0.25rem 0.6rem; }
.save-state.dirty { background: #fff7ed; color: #9a3412; }
.autosave-toggle { display: inline-flex; align-items: center; gap: 0.35rem; font-size: 0.85rem; color: #334155; }
.btn-primary { border: none; border-radius: 10px; padding: 0.55rem 0.95rem; background: linear-gradient(135deg, #2563eb, #1d4ed8); color: #fff; font-weight: 600; cursor: pointer; }
.btn-primary:hover { filter: brightness(1.05); }
.panel { border: 1px solid #e2e8f0; border-radius: 14px; background: #fff; margin-bottom: 1rem; }
.panel-head { width: 100%; border: none; background: transparent; display: flex; align-items: center; justify-content: space-between; padding: 1rem 1rem 0.9rem; text-align: left; cursor: pointer; }
.panel-head h2 { margin: 0; font-size: 1.05rem; color: #0f172a; }
.panel-head p { margin: 0.2rem 0 0; color: #64748b; font-size: 0.85rem; }
.panel-body { padding: 0 1rem 1rem; }
.progress-wrap { margin-bottom: 0.8rem; }
.progress-label { display: flex; align-items: baseline; gap: 0.4rem; margin-bottom: 0.35rem; color: #334155; }
.progress-bar { width: 100%; height: 10px; border-radius: 999px; background: #e2e8f0; overflow: hidden; }
.progress-fill { height: 100%; background: linear-gradient(90deg, #10b981, #22c55e); transition: width 0.3s ease; }
.checklist { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 0.6rem; }
.check-item { border: 1px solid #e2e8f0; background: #f8fafc; border-radius: 10px; padding: 0.6rem; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 0.2rem; }
.check-item.done { border-color: #86efac; background: #f0fdf4; }
.check-item span { font-size: 0.75rem; color: #64748b; }
.check-item.done span { color: #166534; }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.8rem; }
.field { display: flex; flex-direction: column; gap: 0.25rem; margin-bottom: 0.75rem; }
.field.compact { margin-bottom: 0.4rem; }
.field label { font-size: 0.85rem; font-weight: 600; color: #334155; }
.field small { font-size: 0.75rem; color: #64748b; }
.error-inline { color: #b42318; }
.input, .textarea, select.input { width: 100%; border: 1px solid #cbd5e1; border-radius: 10px; padding: 0.55rem 0.7rem; font-size: 0.9rem; background: #fff; }
.input:focus, .textarea:focus, select.input:focus { outline: none; border-color: #60a5fa; box-shadow: 0 0 0 3px #bfdbfe88; }
.textarea { min-height: 92px; resize: vertical; }
.checkbox-row { display: inline-flex; align-items: center; gap: 0.5rem; margin-bottom: 0.75rem; color: #334155; font-size: 0.9rem; }
.chip-wrap { display: flex; flex-wrap: wrap; gap: 0.4rem; }
.chip { display: inline-flex; align-items: center; gap: 0.35rem; background: #eff6ff; border: 1px solid #bfdbfe; color: #1e3a8a; border-radius: 999px; padding: 0.28rem 0.55rem; transition: transform 0.18s ease, box-shadow 0.18s ease; }
.chip:hover { transform: translateY(-1px); box-shadow: 0 4px 12px #bfdbfe66; }
.chip-input { width: 130px; border: 1px solid #93c5fd; border-radius: 8px; padding: 0.2rem 0.35rem; font-size: 0.8rem; }
.chip-btn { border: none; background: transparent; color: #1d4ed8; font-size: 0.76rem; cursor: pointer; }
.chip-btn.danger { color: #b42318; }
.row-card { display: grid; grid-template-columns: 1fr auto; gap: 0.5rem; align-items: center; margin-bottom: 0.55rem; }
.card { border: 1px solid #e2e8f0; border-radius: 12px; padding: 0.85rem; margin-bottom: 0.85rem; background: #fafcff; }
.card-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.6rem; }
.card-actions { display: inline-flex; align-items: center; gap: 0.45rem; }
.drag-handle { font-size: 0.75rem; color: #64748b; padding: 0.2rem 0.5rem; border-radius: 999px; border: 1px dashed #cbd5e1; }
.sub-block { margin-top: 0.7rem; padding-top: 0.65rem; border-top: 1px dashed #dbeafe; }
.sub-block h4 { margin: 0 0 0.45rem; font-size: 0.9rem; color: #0f172a; }
.empty-state { border: 1px dashed #cbd5e1; border-radius: 10px; padding: 0.8rem; margin-bottom: 0.8rem; background: #f8fafc; }
.empty-state p { margin: 0 0 0.45rem; color: #475569; }
.btn-ghost { border: 1px solid #cbd5e1; border-radius: 10px; padding: 0.45rem 0.7rem; background: #fff; color: #334155; cursor: pointer; }
.btn-ghost:hover { background: #f8fafc; }
.btn-ghost:disabled { opacity: 0.7; cursor: not-allowed; }
.icon-btn { border: 1px solid #cbd5e1; border-radius: 999px; width: 1.75rem; height: 1.75rem; display: inline-flex; align-items: center; justify-content: center; background: #fff; cursor: pointer; }
.icon-btn.danger { border-color: #fecaca; color: #b42318; }
.icon-btn.danger:hover { background: #fef2f2; }
.import-row { display: grid; grid-template-columns: 1fr auto; gap: 0.7rem; align-items: center; }
.import-btn { display: inline-flex; align-items: center; gap: 0.45rem; justify-content: center; min-width: 112px; }
.spinner-icon { width: 0.95rem; height: 0.95rem; animation: spin 1s linear infinite; }
.toast { position: fixed; right: 1rem; bottom: 1rem; border-radius: 10px; padding: 0.65rem 0.8rem; color: #fff; z-index: 60; box-shadow: 0 10px 25px #00000022; }
.toast.success { background: #15803d; }
.toast.error { background: #b42318; }
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
@media (max-width: 900px) {
  .form-grid { grid-template-columns: 1fr; }
  .save-bar { top: 3.8rem; }
  .import-row { grid-template-columns: 1fr; }
}
</style>


