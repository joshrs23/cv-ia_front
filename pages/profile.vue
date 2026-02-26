<script setup lang="ts">
import { v4 as uuid } from 'uuid';

const { $config } = useNuxtApp();
const errorMessage = ref('');
const successMessage = ref('');
const editingSkillIndex = ref<number | null>(null);
const skillDraft = ref('');
const technologyDrafts = reactive<Record<number, string>>({});
const editingTechnology = ref<{ expIndex:number; techIndex:number } | null>(null);
const technologyEditDraft = ref('');

/* --- Reactive profile --- */
const profile = reactive<any>({
  linkedin:'', github:'', phone:'', location:'',
  about:'', skills:[],
  languages:[],
  awards:[], projects:[],
  experiences:[], educations:[]
});

/* --- Token + load --- */
let token:string|null = null;

const loadProfile = async () => {
  if (!token) return;
  const res:any = await $fetch(`${$config.public.apiBase}/users/me`, {
    headers:{ Authorization:`Bearer ${token}` }
  });

  if (!res.success) {
    navigateTo('/login');
    return;
  }

  Object.assign(profile, res.user);
  profile.experiences.forEach((exp:any) => {
    if (exp.startDate) exp.startDate = exp.startDate.slice(0, 10);
    if (exp.endDate)   exp.endDate   = exp.endDate.slice(0, 10);
  });
  profile.educations.forEach((edu:any) => {
    if (edu.year && edu.year.length > 4) edu.year = edu.year.slice(0, 4);
  });
  profile.awards.forEach((aw:any) => {
    if (aw.date) aw.date = aw.date.slice(0, 10);
  });
  profile.projects.forEach((pr:any) => {
    if (pr.date) pr.date = pr.date.slice(0, 10);
  });
};

onMounted(async () => {
  if (!process.client) return;
  token = localStorage.getItem('token');
  if (!token) return navigateTo('/login');
  try {
    await loadProfile();
  } catch (err:any) {
    errorMessage.value = err?.data?.message || err?.message || 'Failed to load profile';
  }
});

/* --- Helpers add --- */
const addSkill = async (s:string) => {
  const value = (s || '').trim();
  if (!value) return;
  profile.skills.push(value);
  errorMessage.value = '';
  successMessage.value = '';

  try {
    await persistProfile();
    successMessage.value = 'Skill added successfully.';
  } catch (err:any) {
    profile.skills.pop();
    errorMessage.value = err?.data?.message || err?.message || 'Failed to add skill';
  }
};
const addLang    = () => profile.languages.push({ _id:uuid(), name:'', level:'B1' });
const addExp     = () => profile.experiences.push({
  _id:uuid(), title:'', company:'', startDate:'', endDate:'',
  description:'', location:'', modality:'On-site', isCurrent:false,
  technologies: [], achievements: []
});
const addEdu     = () => profile.educations.push({ _id:uuid(), school:'', degree:'', year:'', location:'' });
const addAward   = () => profile.awards.push({ _id:uuid(), title:'', issuer:'', date:'', details:'' });
const addProject = () => profile.projects.push({ _id:uuid(), name:'', description:'', technologies:'', date:'' });

/* --- Helpers remove --- */
const removeSkill = async (i:number) => {
  const removed = profile.skills[i];
  profile.skills.splice(i, 1);
  errorMessage.value = '';
  successMessage.value = '';

  try {
    await persistProfile();
    successMessage.value = 'Skill removed successfully.';
  } catch (err:any) {
    profile.skills.splice(i, 0, removed);
    errorMessage.value = err?.data?.message || err?.message || 'Failed to remove skill';
  }
};
const removeLang    = (i:number)=> profile.languages.splice(i,1);
const removeExp     = (i:number)=> profile.experiences.splice(i,1);
const removeEdu     = (i:number)=> profile.educations.splice(i,1);
const removeAward   = (i:number)=> profile.awards.splice(i,1);
const removeProject = (i:number)=> profile.projects.splice(i,1);

const startEditSkill = (i:number) => {
  editingSkillIndex.value = i;
  skillDraft.value = profile.skills[i] || '';
};

const cancelEditSkill = () => {
  editingSkillIndex.value = null;
  skillDraft.value = '';
};

const persistProfile = async () => {
  if (!token) throw new Error('No active session');
  await $fetch(`${$config.public.apiBase}/users/update`, {
    method:'POST',
    body:profile,
    headers:{ Authorization:`Bearer ${token}` }
  });
};

const saveEditedSkill = async (i:number) => {
  const value = skillDraft.value.trim();
  if (!value) {
    errorMessage.value = 'Skill cannot be empty.';
    return;
  }

  const previous = profile.skills[i];
  profile.skills[i] = value;
  editingSkillIndex.value = null;
  skillDraft.value = '';
  errorMessage.value = '';
  successMessage.value = '';

  try {
    await persistProfile();
    successMessage.value = 'Skill updated successfully.';
  } catch (err:any) {
    profile.skills[i] = previous;
    errorMessage.value = err?.data?.message || err?.message || 'Failed to update skill';
  }
};

const addTechnology = async (expIndex:number) => {
  const value = (technologyDrafts[expIndex] || '').trim();
  if (!value) return;
  if (!Array.isArray(profile.experiences[expIndex].technologies)) {
    profile.experiences[expIndex].technologies = [];
  }
  profile.experiences[expIndex].technologies.push(value);
  technologyDrafts[expIndex] = '';
  errorMessage.value = '';
  successMessage.value = '';

  try {
    await persistProfile();
    successMessage.value = 'Technology added successfully.';
  } catch (err:any) {
    profile.experiences[expIndex].technologies.pop();
    errorMessage.value = err?.data?.message || err?.message || 'Failed to add technology';
  }
};

const startEditTechnology = (expIndex:number, techIndex:number) => {
  editingTechnology.value = { expIndex, techIndex };
  technologyEditDraft.value = profile.experiences[expIndex].technologies[techIndex] || '';
};

const cancelEditTechnology = () => {
  editingTechnology.value = null;
  technologyEditDraft.value = '';
};

const saveEditedTechnology = async (expIndex:number, techIndex:number) => {
  const value = technologyEditDraft.value.trim();
  if (!value) {
    errorMessage.value = 'Technology cannot be empty.';
    return;
  }

  const previous = profile.experiences[expIndex].technologies[techIndex];
  profile.experiences[expIndex].technologies[techIndex] = value;
  editingTechnology.value = null;
  technologyEditDraft.value = '';
  errorMessage.value = '';
  successMessage.value = '';

  try {
    await persistProfile();
    successMessage.value = 'Technology updated successfully.';
  } catch (err:any) {
    profile.experiences[expIndex].technologies[techIndex] = previous;
    errorMessage.value = err?.data?.message || err?.message || 'Failed to update technology';
  }
};

const removeTechnology = async (expIndex:number, techIndex:number) => {
  const removed = profile.experiences[expIndex].technologies[techIndex];
  profile.experiences[expIndex].technologies.splice(techIndex, 1);
  errorMessage.value = '';
  successMessage.value = '';

  try {
    await persistProfile();
    successMessage.value = 'Technology removed successfully.';
  } catch (err:any) {
    profile.experiences[expIndex].technologies.splice(techIndex, 0, removed);
    errorMessage.value = err?.data?.message || err?.message || 'Failed to remove technology';
  }
};

const removeAchievement = async (expIndex:number, achievementIndex:number) => {
  const removed = profile.experiences[expIndex].achievements[achievementIndex];
  profile.experiences[expIndex].achievements.splice(achievementIndex, 1);
  errorMessage.value = '';
  successMessage.value = '';

  try {
    await persistProfile();
    successMessage.value = 'Achievement removed successfully.';
  } catch (err:any) {
    profile.experiences[expIndex].achievements.splice(achievementIndex, 0, removed);
    errorMessage.value = err?.data?.message || err?.message || 'Failed to remove achievement';
  }
};

/* --- Save profile --- */
const save = async () => {
  if (!token) return;
  errorMessage.value = '';
  successMessage.value = '';
  try {
    await persistProfile();
    successMessage.value = 'Profile saved successfully.';
    navigateTo('/dashboard');
  } catch (err:any) {
    errorMessage.value = err?.data?.message || err?.message || 'Failed to save profile';
  }
};

/* --- Import & upload CV --- */
const importText = async () => {
  if (!token) return;
  errorMessage.value = '';
  successMessage.value = '';
  const txt = prompt('Paste your LinkedIn text:');
  if (!txt) return;
  try {
    await $fetch(`${$config.public.apiBase}/users/import`, {
      method:'POST',
      body:{ linkedinText:txt },
      headers:{ Authorization:`Bearer ${token}` }
    });
    await loadProfile();
    successMessage.value = 'LinkedIn data imported successfully.';
  } catch (err:any) {
    errorMessage.value = err?.data?.message || err?.message || 'Failed to import LinkedIn data';
  }
};

const uploadPdf = async (e:Event)=>{
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file || !token) return;
  errorMessage.value = '';
  successMessage.value = '';
  const fd = new FormData();
  fd.append('cv', file);
  try {
    await $fetch(`${$config.public.apiBase}/users/upload-cv`, {
      method:'POST',
      body:fd,
      headers:{ Authorization:`Bearer ${token}` }
    });
    await loadProfile();
    successMessage.value = 'PDF uploaded successfully.';
  } catch (err:any) {
    errorMessage.value = err?.data?.message || err?.message || 'Failed to upload PDF';
  }
};
</script>

<template>
  <div class="max-w-3xl mx-auto">
    <h1 class="text-2xl font-bold mb-4">Complete your profile</h1>
    <InlineNotice :message="errorMessage" type="error" />
    <InlineNotice :message="successMessage" type="success" />

    <!-- Basic contact -->
    <input v-model="profile.linkedin" placeholder="LinkedIn URL" class="input"/>
    <input v-model="profile.github" placeholder="GitHub URL" class="input"/>
    <input v-model="profile.phone" placeholder="Phone" class="input"/>
    <input v-model="profile.location" placeholder="City, State (e.g., Montreal, QC)" class="input"/>
    <textarea v-model="profile.about" placeholder="Professional Summary" class="textarea h-28"/>

    <!-- Skills -->
    <h3 class="section">Skills</h3>
    <input
      @keyup.enter="addSkill(($event.target as HTMLInputElement).value); ($event.target as HTMLInputElement).value=''"
      placeholder="Press enter to add skill"
      class="input"
    />
    <div class="skill-list">
      <span v-for="(s,i) in profile.skills" :key="i" class="tag">
        <template v-if="editingSkillIndex === i">
          <input
            v-model="skillDraft"
            class="skill-edit-input"
            @keyup.enter="saveEditedSkill(i)"
          />
          <button class="skill-action" @click="saveEditedSkill(i)">Save</button>
          <button class="skill-action" @click="cancelEditSkill">Cancel</button>
        </template>
        <template v-else>
          {{ s }}
          <button class="skill-action" @click="startEditSkill(i)">Edit</button>
          <button class="skill-action skill-delete" @click="removeSkill(i)">X</button>
        </template>
      </span>
    </div>

    <!-- Languages -->
    <h3 class="section">Languages</h3>
    <div v-for="(lang,i) in profile.languages" :key="lang._id" class="lang-row">
      <input v-model="lang.name" placeholder="Language" class="input w-1/2"/>
      <select v-model="lang.level" class="input w-1/2">
        <option v-for="l in ['A1','A2','B1','B2','C1','C2','Native']" :key="l">{{ l }}</option>
      </select>
      <button class="text-sm text-red-600" @click="removeLang(i)">X</button>
    </div>
    <button @click="addLang" class="btn mb-4">Add Language</button>

    <!-- Experience -->
    <h3 class="section">Experience</h3>
    <div v-for="(exp,i) in profile.experiences" :key="exp._id" class="card">
      <div class="text-right mb-1">
        <button class="text-red-600 text-sm" @click="removeExp(i)">Delete X</button>
      </div>
      <input v-model="exp.title" placeholder="Title" class="input"/>
      <input v-model="exp.company" placeholder="Company" class="input"/>
      <input v-model="exp.location" placeholder="Location (city / remote)" class="input"/>
      <select v-model="exp.modality" class="input">
        <option>On-site</option><option>Remote</option><option>Hybrid</option>
      </select>
      <label class="flex items-center gap-2">
        <input type="checkbox" v-model="exp.isCurrent"> Currently working
      </label>
      <input v-model="exp.startDate" type="date" class="input"/>
      <input v-if="!exp.isCurrent" v-model="exp.endDate" type="date" class="input"/>
      <textarea v-model="exp.description" placeholder="Description" class="textarea"/>

      <label class="font-semibold mt-2">Technologies used</label>
      <input
        v-model="technologyDrafts[i]"
        @keyup.enter="addTechnology(i)"
        placeholder="Type a technology and press Enter"
        class="input"
      />
      <div class="skill-list">
        <span v-for="(tech, t) in exp.technologies" :key="'tech-' + t" class="tag">
          <template v-if="editingTechnology && editingTechnology.expIndex === i && editingTechnology.techIndex === t">
            <input
              v-model="technologyEditDraft"
              class="skill-edit-input"
              @keyup.enter="saveEditedTechnology(i, t)"
            />
            <button class="skill-action" @click="saveEditedTechnology(i, t)">Save</button>
            <button class="skill-action" @click="cancelEditTechnology">Cancel</button>
          </template>
          <template v-else>
            {{ tech }}
            <button class="skill-action" @click="startEditTechnology(i, t)">Edit</button>
            <button class="skill-action skill-delete" @click="removeTechnology(i, t)">X</button>
          </template>
        </span>
      </div>

      <label class="font-semibold mt-2">Key Achievements</label>
      <div v-for="(ach, a) in exp.achievements" :key="'ach-' + a" class="achievement-row">
        <input
          v-model="exp.achievements[a]"
          placeholder="e.g., Improved performance by 30%"
          class="input achievement-input"
        />
        <button class="achievement-delete" @click="removeAchievement(i, a)" aria-label="Delete achievement">✕</button>
      </div>
      <button class="text-sm text-blue-600" @click="exp.achievements.push('')">+ Add Achievement</button>
    </div>
    <button @click="addExp" class="btn mb-4">Add Experience</button>

    <!-- Education -->
    <h3 class="section">Education</h3>
    <div v-for="(edu,i) in profile.educations" :key="edu._id" class="card">
      <div class="text-right mb-1">
        <button class="text-red-600 text-sm" @click="removeEdu(i)">Delete X</button>
      </div>
      <input v-model="edu.school" placeholder="School" class="input"/>
      <input v-model="edu.degree" placeholder="Degree" class="input"/>
      <input v-model="edu.year" placeholder="Year" class="input"/>
      <input v-model="edu.location" placeholder="City, Country (e.g. Montreal, Canada)" class="input"/>
    </div>
    <button @click="addEdu" class="btn mb-4">Add Education</button>

    <!-- Awards -->
    <h3 class="section">Awards</h3>
    <div v-for="(aw,i) in profile.awards" :key="aw._id" class="card">
      <div class="text-right mb-1">
        <button class="text-red-600 text-sm" @click="removeAward(i)">Delete X</button>
      </div>
      <input v-model="aw.title" placeholder="Title" class="input"/>
      <input v-model="aw.issuer" placeholder="Issuer" class="input"/>
      <input v-model="aw.date" type="date" class="input"/>
      <textarea v-model="aw.details" placeholder="Details" class="textarea"/>
    </div>
    <button @click="addAward" class="btn mb-4">Add Award</button>

    <!-- Projects -->
    <h3 class="section">Projects</h3>
    <div v-for="(pr,i) in profile.projects" :key="pr._id" class="card">
      <div class="text-right mb-1">
        <button class="text-red-600 text-sm" @click="removeProject(i)">Delete X</button>
      </div>
      <input v-model="pr.name" placeholder="Project title" class="input"/>
      <input v-model="pr.date" type="date" class="input"/>
      <input v-model="pr.technologies" placeholder="Technologies (comma separated)" class="input"/>
      <textarea v-model="pr.description" placeholder="Description" class="textarea"/>
    </div>
    <button @click="addProject" class="btn mb-4">Add Project</button>

    <!-- Import / CV -->
    <div class="my-4">
      <button @click="importText" class="btn">Import LinkedIn Text</button>
      <input type="file" accept="application/pdf" @change="uploadPdf" class="ml-2"/>
    </div>

    <button @click="save" class="btn">Save Profile</button>
  </div>
</template>

<style scoped>
.input{display:block;width:100%;margin-bottom:.5rem;padding:.5rem;border:1px solid #ccc;border-radius:4px}
.textarea{width:100%;margin-bottom:.5rem;padding:.5rem;border:1px solid #ccc;border-radius:4px}
.btn{background:#007bff;color:#fff;padding:.5rem 1rem;border:none;border-radius:4px;transition:background .2s}
.btn:hover{background:#0069d9}
.tag{background:#cce5ff;padding:.3rem .6rem;margin:.2rem;border-radius:.3rem;display:inline-flex;align-items:center}
.skill-list{display:flex;flex-wrap:wrap;gap:.35rem}
.skill-edit-input{display:inline-block;width:140px;margin:0 .35rem;padding:.2rem .35rem;border:1px solid #9ab8df;border-radius:4px;background:#fff}
.skill-action{margin-left:.35rem;font-size:.75rem;color:#0b4b8f}
.skill-action:hover{text-decoration:underline}
.skill-delete{color:#b42318}
.achievement-row{display:flex;align-items:center;gap:.5rem}
.achievement-input{margin-bottom:0}
.achievement-delete{display:inline-flex;align-items:center;justify-content:center;height:1.5rem;width:1.5rem;border-radius:9999px;border:1px solid #f1b6b0;font-size:.85rem;color:#b42318;background:#fff}
.achievement-delete:hover{background:#fee4e2;border-color:#f19990}
.card{border:1px solid #ccc;padding:1rem;margin:.5rem 0;border-radius:4px}
.section{font-weight:600;margin-top:1.2rem}
.lang-row{display:flex;gap:.5rem;align-items:center;margin-bottom:.5rem}
</style>
