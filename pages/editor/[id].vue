<script setup>
import { validateGenerationResultContract } from '~/utils/generationResultValidator'

const cfg = useRuntimeConfig()
const route = useRoute()
const token = process.client ? localStorage.getItem('token') : null
const entryId = computed(() => String(route.params.id || ''))

const loading = ref(true)
const saving = ref(false)
const downloading = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

const ALLOWED_LANGUAGES = ['English', 'Spanish', 'French']
const PDF_I18N = {
  English: {
    summary: 'Summary',
    skills: 'Skills',
    professionalExperience: 'Professional Experience',
    additionalExperience: 'Additional Experience',
    education: 'Education',
    awards: 'Awards',
    languages: 'Languages',
    projects: 'Projects',
    technologies: 'Technologies',
    dear: 'Dear',
    hiringManager: 'Hiring Manager',
    sincerely: 'Sincerely'
  },
  Spanish: {
    summary: 'Resumen',
    skills: 'Habilidades',
    professionalExperience: 'Experiencia Profesional',
    additionalExperience: 'Experiencia Adicional',
    education: 'Educacion',
    awards: 'Premios',
    languages: 'Idiomas',
    projects: 'Proyectos',
    technologies: 'Tecnologias',
    dear: 'Estimado/a',
    hiringManager: 'Gerente de contratacion',
    sincerely: 'Atentamente'
  },
  French: {
    summary: 'Resume',
    skills: 'Competences',
    professionalExperience: 'Experience Professionnelle',
    additionalExperience: 'Experience Supplementaire',
    education: 'Formation',
    awards: 'Distinctions',
    languages: 'Langues',
    projects: 'Projets',
    technologies: 'Technologies',
    dear: 'Cher/Chere',
    hiringManager: 'Responsable du recrutement',
    sincerely: 'Cordialement'
  }
}

const form = reactive({
  id: '',
  company: '',
  position: '',
  cvLanguage: 'English',
  resume: {},
  coverLetter: {}
})
const skillDrafts = reactive({})

function getPdfLabels(language){
  return PDF_I18N[language] || PDF_I18N.English
}

function localizeRecipient(recipient, labels){
  const value = String(recipient || '').trim()
  if (!value) return labels.hiringManager
  if (value.toLowerCase() === 'hiring manager') return labels.hiringManager
  return value
}

function localizeClosing(closing, labels){
  const value = String(closing || '').trim()
  if (!value) return ''
  if (/^sincerely\b/i.test(value)) {
    return value.replace(/^sincerely\b/i, labels.sincerely)
  }
  return value
}

function sanitizeFilePart(value){
  return String(value || '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^\w-]/g, '')
}

function addSkillCategory(){
  if (!form.resume.skills || typeof form.resume.skills !== 'object') form.resume.skills = {}
  let index = 1
  let key = `Category${index}`
  while (Object.prototype.hasOwnProperty.call(form.resume.skills, key)) {
    index += 1
    key = `Category${index}`
  }
  form.resume.skills[key] = []
  skillDrafts[key] = ''
}

function removeSkillCategory(key){
  if (!form.resume.skills || typeof form.resume.skills !== 'object') return
  delete form.resume.skills[key]
  delete skillDrafts[key]
}

function renameSkillCategory(oldKey, newKey){
  if (!form.resume.skills || typeof form.resume.skills !== 'object') return
  const trimmed = String(newKey || '').trim()
  if (!trimmed || trimmed === oldKey) return
  if (Object.prototype.hasOwnProperty.call(form.resume.skills, trimmed)) return
  form.resume.skills[trimmed] = form.resume.skills[oldKey]
  delete form.resume.skills[oldKey]
  skillDrafts[trimmed] = skillDrafts[oldKey] ?? (Array.isArray(form.resume.skills[trimmed]) ? form.resume.skills[trimmed].join(', ') : '')
  delete skillDrafts[oldKey]
}

function commitSkillDraft(key){
  const raw = String(skillDrafts[key] ?? '')
  const parsed = raw.split(',').map((s) => s.trim()).filter(Boolean)
  form.resume.skills[key] = parsed
  skillDrafts[key] = parsed.join(', ')
}

function commitAllSkillDrafts(){
  Object.keys(form.resume.skills || {}).forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(skillDrafts, key)) {
      commitSkillDraft(key)
    }
  })
}

function addItem(listName, factory){
  if (!Array.isArray(form.resume[listName])) form.resume[listName] = []
  form.resume[listName].push(factory())
}

function removeItem(listName, index){
  if (!Array.isArray(form.resume[listName])) return
  form.resume[listName].splice(index, 1)
}

function addCoverParagraph(){
  if (!Array.isArray(form.coverLetter.body)) form.coverLetter.body = []
  form.coverLetter.body.push('')
}

function removeCoverParagraph(index){
  if (!Array.isArray(form.coverLetter.body)) return
  form.coverLetter.body.splice(index, 1)
}

function normalizeEntry(entry){
  return {
    id: entry?._id || '',
    company: entry?.company || '',
    position: entry?.position || '',
    cvLanguage: ALLOWED_LANGUAGES.includes(entry?.cvLanguage) ? entry.cvLanguage : 'English',
    resume: {
      personalInformation: {
        name: entry?.resume?.personalInformation?.name || '',
        email: entry?.resume?.personalInformation?.email || '',
        phone: entry?.resume?.personalInformation?.phone || '',
        location: entry?.resume?.personalInformation?.location || '',
        linkedin: entry?.resume?.personalInformation?.linkedin || '',
        github: entry?.resume?.personalInformation?.github || ''
      },
      professionalHeadline: entry?.resume?.professionalHeadline || '',
      summary: entry?.resume?.summary || '',
      skills: entry?.resume?.skills && typeof entry.resume.skills === 'object' ? entry.resume.skills : {},
      professionalExperience: Array.isArray(entry?.resume?.professionalExperience) ? entry.resume.professionalExperience : [],
      additionalExperience: Array.isArray(entry?.resume?.additionalExperience) ? entry.resume.additionalExperience : [],
      education: Array.isArray(entry?.resume?.education) ? entry.resume.education : [],
      awards: Array.isArray(entry?.resume?.awards) ? entry.resume.awards : [],
      languages: Array.isArray(entry?.resume?.languages) ? entry.resume.languages : [],
      projects: Array.isArray(entry?.resume?.projects) ? entry.resume.projects : []
    },
    coverLetter: {
      date: entry?.coverLetter?.date || '',
      recipient: entry?.coverLetter?.recipient || 'Hiring Manager',
      body: Array.isArray(entry?.coverLetter?.body) ? entry.coverLetter.body : [],
      closing: entry?.coverLetter?.closing || ''
    }
  }
}

async function loadEntry(){
  if (!token) {
    navigateTo('/login')
    return
  }
  loading.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const r = await $fetch(`${cfg.public.apiBase}/entries/${entryId.value}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
    if (!r?.success || !r?.entry) {
      errorMessage.value = r?.message || 'Unable to load entry'
      return
    }
    const normalized = normalizeEntry(r.entry)
    Object.assign(form, normalized)
    Object.keys(skillDrafts).forEach((key) => delete skillDrafts[key])
    Object.keys(form.resume.skills || {}).forEach((key) => {
      skillDrafts[key] = Array.isArray(form.resume.skills[key]) ? form.resume.skills[key].join(', ') : ''
    })
  } catch (err) {
    errorMessage.value = err?.data?.message || err?.message || 'Unable to load entry'
  } finally {
    loading.value = false
  }
}

async function save(){
  if (saving.value) return
  errorMessage.value = ''
  successMessage.value = ''
  commitAllSkillDrafts()
  const contractValidation = validateGenerationResultContract({
    schemaVersion: '1.0',
    resume: form.resume,
    coverLetter: form.coverLetter
  })
  if (!contractValidation.valid) {
    errorMessage.value = `Contract validation failed: ${contractValidation.errors[0] || 'invalid data'}`
    return
  }
  saving.value = true
  try {
    const r = await $fetch(`${cfg.public.apiBase}/entries/update`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: {
        id: form.id,
        company: form.company,
        position: form.position,
        cvLanguage: form.cvLanguage,
        resume: form.resume,
        coverLetter: form.coverLetter
      }
    })
    if (!r?.success) {
      errorMessage.value = r?.message || 'Unable to save changes'
      return
    }
    successMessage.value = 'Entry updated successfully.'
  } catch (err) {
    errorMessage.value = err?.data?.message || err?.message || 'Unable to save changes'
  } finally {
    saving.value = false
  }
}

async function download(kind){
  if (downloading.value) return
  commitAllSkillDrafts()
  const payload = kind === 'resume' ? form.resume : form.coverLetter
  const contractValidation = validateGenerationResultContract({
    schemaVersion: '1.0',
    resume: form.resume,
    coverLetter: form.coverLetter
  })
  if (!contractValidation.valid) {
    errorMessage.value = `Cannot export invalid data: ${contractValidation.errors[0] || 'invalid data'}`
    return
  }
  downloading.value = true
  errorMessage.value = ''
  try {
    const { jsPDF } = await import('jspdf')
    makePdf(
      jsPDF,
      kind === 'resume' ? 'resume' : 'coverLetter',
      payload,
      form.cvLanguage,
      sanitizeFilePart(form.company) || 'cv',
      sanitizeFilePart(form.position) || 'document'
    )
  } catch (err) {
    errorMessage.value = err?.message || 'Unable to export PDF'
  } finally {
    downloading.value = false
  }
}

function makePdf(jsPDF, docType, data, language = 'English', fileCompany = 'cv', filePosition = 'document'){
  const doc = new jsPDF({ unit:'pt', format:'a4' })
  const M=48, WRAP=515, H=842
  let y=64
  const labels = getPdfLabels(language)

  function addTextBlock(txt, font='Times', style='normal', size=11, indent=0){
    if (!txt) return y
    doc.setFont(font, style).setFontSize(size)
    const lines = doc.splitTextToSize(String(txt), WRAP - indent)
    lines.forEach((line) => {
      if (y > H - 62) {
        doc.addPage()
        y = 64
      }
      doc.text(line, M + indent, y)
      y += 14
    })
    return y
  }

  function addSectionHeader(title){
    doc.setFont('Helvetica','bold').setFontSize(14).text(title, M, y)
    y += 6
    doc.setLineWidth(0.6).line(M, y, M + WRAP, y)
    y += 18
  }

  if (docType === 'resume') {
    doc.setFont('Helvetica','bold').setFontSize(20)
    doc.text(data.personalInformation?.name || '', M, y)
    y += 24
    doc.setFont('Helvetica','normal').setFontSize(14)
    doc.text(data.professionalHeadline || '', M, y)
    y += 24
    doc.setFont('Times','normal').setFontSize(11)
    const contact = [
      `Email: ${data.personalInformation?.email || ''}`,
      `Phone: ${data.personalInformation?.phone || ''}`,
      `Location: ${data.personalInformation?.location || ''}`,
      `LinkedIn: ${data.personalInformation?.linkedin || ''}`,
      `GitHub: ${data.personalInformation?.github || ''}`
    ].join('   •   ')
    y = addTextBlock(contact)
    y += 10
    doc.setLineWidth(1).line(M, y, M + WRAP, y)
    y += 20

    addSectionHeader(labels.summary)
    y = addTextBlock(data.summary || '')
    y += 10

    addSectionHeader(labels.skills)
    Object.keys(data.skills || {}).forEach((cat) => {
      y = addTextBlock(`${cat}: ${(data.skills[cat] || []).join(', ')}`)
    })
    y += 10

    addSectionHeader(labels.professionalExperience)
    ;(data.professionalExperience || []).forEach((exp) => {
      doc.setFont('Helvetica','bold').setFontSize(12).text(exp.title || '', M, y)
      y += 14
      doc.setFont('Times','italic').setFontSize(11)
      y = addTextBlock(`${exp.company || ''}, ${exp.location || ''} (${exp.modality || ''})  ${exp.startDate || ''} - ${exp.endDate || ''}`)
      ;(exp.responsibilities || []).forEach((r) => {
        y = addTextBlock(`• ${r}`, 'Times', 'normal', 11, 12)
      })
      if (Array.isArray(exp.technologies) && exp.technologies.length) {
        y = addTextBlock(`${labels.technologies}: ${exp.technologies.join(', ')}`, 'Times', 'italic', 11, 12)
      }
      y += 12
    })

    if (Array.isArray(data.additionalExperience) && data.additionalExperience.length) {
      addSectionHeader(labels.additionalExperience)
      data.additionalExperience.forEach((item) => {
        y = addTextBlock(item, 'Times', 'normal', 11, 12)
      })
      y += 12
    }

    if (Array.isArray(data.education) && data.education.length) {
      addSectionHeader(labels.education)
      data.education.forEach((ed) => {
        doc.setFont('Helvetica','bold').setFontSize(12).text(ed.degree || '', M, y)
        y += 14
        doc.setFont('Times','italic').setFontSize(11)
        y = addTextBlock(`${ed.school || ''}, ${ed.location || ''} ${ed.year || ''}`)
        y += 12
      })
    }

    if (Array.isArray(data.awards) && data.awards.length) {
      addSectionHeader(labels.awards)
      data.awards.forEach((a) => {
        y = addTextBlock(`${a.title || ''} - ${a.issuer || ''} (${a.date || ''})`)
      })
      y += 12
    }

    if (Array.isArray(data.languages) && data.languages.length) {
      addSectionHeader(labels.languages)
      y = addTextBlock(data.languages.map((l) => `${l.name || ''}: ${l.level || ''}`).join(' • '))
      y += 12
    }

    if (Array.isArray(data.projects) && data.projects.length) {
      addSectionHeader(labels.projects)
      data.projects.forEach((p) => {
        doc.setFont('Helvetica','bold').setFontSize(12).text(p.name || '', M, y)
        y += 14
        doc.setFont('Times','italic').setFontSize(11)
        y = addTextBlock(`${p.role || ''} - ${p.date || ''}`)
        y = addTextBlock(p.description || '')
        y += 12
      })
    }
  } else {
    doc.setFont('Times','normal').setFontSize(11)
    y = addTextBlock(`${data.date || ''}`)
    y += 20
    const recipient = localizeRecipient(data.recipient, labels)
    y = addTextBlock(`${labels.dear} ${recipient},`)
    y += 20
    ;(data.body || []).forEach((p) => {
      y = addTextBlock(p)
      y += 20
    })
    y = addTextBlock(localizeClosing(data.closing, labels))
  }

  const fileSuffix = docType === 'resume' ? 'RESUME' : 'COVER_LETTER'
  doc.save(`${fileCompany}_${filePosition}_${fileSuffix}.pdf`)
}

onMounted(loadEntry)
</script>

<template>
  <div class="max-w-5xl mx-auto">
    <div class="flex items-center justify-between mb-4">
      <h1 class="text-2xl font-bold">Edit Generated Entry</h1>
      <div class="space-x-2">
        <button class="btn-secondary" @click="navigateTo('/generate')">Back</button>
        <button class="btn" :disabled="saving || loading" @click="save">
          {{ saving ? 'Saving...' : 'Save Changes' }}
        </button>
      </div>
    </div>

    <InlineNotice :message="errorMessage" type="error" />
    <InlineNotice :message="successMessage" type="success" />

    <div v-if="loading" class="text-sm text-gray-600">Loading entry...</div>
    <div v-else class="space-y-4">
      <div class="card">
        <h2 class="section-title">Meta</h2>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label class="label">Company</label>
            <input v-model="form.company" class="input" />
          </div>
          <div>
            <label class="label">Position</label>
            <input v-model="form.position" class="input" />
          </div>
          <div>
            <label class="label">Language</label>
            <select v-model="form.cvLanguage" class="input">
              <option v-for="lang in ALLOWED_LANGUAGES" :key="lang">{{ lang }}</option>
            </select>
          </div>
        </div>
      </div>

      <details open class="card">
        <summary class="section-title cursor-pointer">Personal Information</summary>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
          <div><label class="label">Name</label><input v-model="form.resume.personalInformation.name" class="input" /></div>
          <div><label class="label">Email</label><input v-model="form.resume.personalInformation.email" class="input" /></div>
          <div><label class="label">Phone</label><input v-model="form.resume.personalInformation.phone" class="input" /></div>
          <div><label class="label">Location</label><input v-model="form.resume.personalInformation.location" class="input" /></div>
          <div><label class="label">LinkedIn</label><input v-model="form.resume.personalInformation.linkedin" class="input" /></div>
          <div><label class="label">GitHub</label><input v-model="form.resume.personalInformation.github" class="input" /></div>
        </div>
      </details>

      <details open class="card">
        <summary class="section-title cursor-pointer">Headline and Summary</summary>
        <div class="mt-3">
          <label class="label">Professional Headline</label>
          <input v-model="form.resume.professionalHeadline" class="input" />
          <label class="label">Summary</label>
          <textarea v-model="form.resume.summary" class="textarea h-28" />
        </div>
      </details>

      <details open class="card">
        <summary class="section-title cursor-pointer">Skills</summary>
        <div class="mt-3 space-y-3">
          <div
            v-for="(values, key) in form.resume.skills"
            :key="key"
            class="border border-gray-200 rounded p-3"
          >
            <div class="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-2">
              <input
                class="input mb-0"
                :value="key"
                @change="renameSkillCategory(key, $event.target.value)"
              />
              <button class="btn-danger" @click="removeSkillCategory(key)">Delete Category</button>
            </div>
            <label class="label mt-2">Skills (comma separated)</label>
            <input
              class="input mb-0"
              :value="skillDrafts[key] ?? (Array.isArray(values) ? values.join(', ') : '')"
              @input="skillDrafts[key] = $event.target.value"
              @blur="commitSkillDraft(key)"
              @keydown.enter.prevent="commitSkillDraft(key)"
            />
          </div>
          <button class="btn-secondary" @click="addSkillCategory">Add Category</button>
        </div>
      </details>

      <details open class="card">
        <summary class="section-title cursor-pointer">Professional Experience</summary>
        <div class="mt-3 space-y-3">
          <div
            v-for="(exp, idx) in form.resume.professionalExperience"
            :key="idx"
            class="border border-gray-200 rounded p-3"
          >
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div><label class="label">Title</label><input v-model="exp.title" class="input" /></div>
              <div><label class="label">Company</label><input v-model="exp.company" class="input" /></div>
              <div><label class="label">Location</label><input v-model="exp.location" class="input" /></div>
              <div><label class="label">Modality</label><input v-model="exp.modality" class="input" /></div>
              <div><label class="label">Start Date (YYYY-MM)</label><input v-model="exp.startDate" class="input" /></div>
              <div><label class="label">End Date (YYYY-MM or Present)</label><input v-model="exp.endDate" class="input" /></div>
            </div>
            <label class="label">Responsibilities (one per line)</label>
            <textarea
              class="textarea h-24"
              :value="Array.isArray(exp.responsibilities) ? exp.responsibilities.join('\n') : ''"
              @input="exp.responsibilities = $event.target.value.split('\n').map(v => v.trim()).filter(Boolean)"
            />
            <label class="label">Technologies (comma separated)</label>
            <input
              class="input"
              :value="Array.isArray(exp.technologies) ? exp.technologies.join(', ') : ''"
              @input="exp.technologies = $event.target.value.split(',').map(v => v.trim()).filter(Boolean)"
            />
            <button class="btn-danger" @click="removeItem('professionalExperience', idx)">Delete Experience</button>
          </div>
          <button
            class="btn-secondary"
            @click="addItem('professionalExperience', () => ({ title:'', company:'', location:'', modality:'', startDate:'', endDate:'', responsibilities:[], technologies:[] }))"
          >
            Add Experience
          </button>
        </div>
      </details>

      <details open class="card">
        <summary class="section-title cursor-pointer">Additional Experience</summary>
        <div class="mt-3 space-y-2">
          <div v-for="(item, idx) in form.resume.additionalExperience" :key="idx" class="flex gap-2">
            <input v-model="form.resume.additionalExperience[idx]" class="input mb-0" />
            <button class="btn-danger" @click="removeItem('additionalExperience', idx)">Delete</button>
          </div>
          <button class="btn-secondary" @click="addItem('additionalExperience', () => '')">Add Item</button>
        </div>
      </details>

      <details open class="card">
        <summary class="section-title cursor-pointer">Education</summary>
        <div class="mt-3 space-y-3">
          <div v-for="(ed, idx) in form.resume.education" :key="idx" class="border border-gray-200 rounded p-3">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div><label class="label">Degree</label><input v-model="ed.degree" class="input" /></div>
              <div><label class="label">School</label><input v-model="ed.school" class="input" /></div>
              <div><label class="label">Location</label><input v-model="ed.location" class="input" /></div>
              <div><label class="label">Year</label><input v-model="ed.year" class="input" /></div>
            </div>
            <button class="btn-danger" @click="removeItem('education', idx)">Delete Education</button>
          </div>
          <button class="btn-secondary" @click="addItem('education', () => ({ degree:'', school:'', location:'', year:'' }))">Add Education</button>
        </div>
      </details>

      <details open class="card">
        <summary class="section-title cursor-pointer">Awards</summary>
        <div class="mt-3 space-y-3">
          <div v-for="(award, idx) in form.resume.awards" :key="idx" class="border border-gray-200 rounded p-3">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div><label class="label">Title</label><input v-model="award.title" class="input" /></div>
              <div><label class="label">Issuer</label><input v-model="award.issuer" class="input" /></div>
              <div><label class="label">Date</label><input v-model="award.date" class="input" /></div>
              <div><label class="label">Details</label><input v-model="award.details" class="input" /></div>
            </div>
            <button class="btn-danger" @click="removeItem('awards', idx)">Delete Award</button>
          </div>
          <button class="btn-secondary" @click="addItem('awards', () => ({ title:'', issuer:'', date:'', details:'' }))">Add Award</button>
        </div>
      </details>

      <details open class="card">
        <summary class="section-title cursor-pointer">Languages and Projects</summary>
        <div class="mt-3">
          <h3 class="font-semibold mb-2">Languages</h3>
          <div v-for="(lang, idx) in form.resume.languages" :key="`lang-${idx}`" class="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-2 mb-2">
            <input v-model="lang.name" class="input mb-0" placeholder="Language" />
            <input v-model="lang.level" class="input mb-0" placeholder="Level" />
            <button class="btn-danger" @click="removeItem('languages', idx)">Delete</button>
          </div>
          <button class="btn-secondary mb-4" @click="addItem('languages', () => ({ name:'', level:'' }))">Add Language</button>

          <h3 class="font-semibold mb-2">Projects</h3>
          <div v-for="(project, idx) in form.resume.projects" :key="`project-${idx}`" class="border border-gray-200 rounded p-3 mb-3">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div><label class="label">Name</label><input v-model="project.name" class="input" /></div>
              <div><label class="label">Role</label><input v-model="project.role" class="input" /></div>
              <div><label class="label">Technologies</label><input v-model="project.technologies" class="input" /></div>
              <div><label class="label">Date</label><input v-model="project.date" class="input" /></div>
            </div>
            <label class="label">Description</label>
            <textarea v-model="project.description" class="textarea h-20" />
            <button class="btn-danger" @click="removeItem('projects', idx)">Delete Project</button>
          </div>
          <button class="btn-secondary" @click="addItem('projects', () => ({ name:'', role:'', technologies:'', description:'', date:'' }))">Add Project</button>
        </div>
      </details>

      <details open class="card">
        <summary class="section-title cursor-pointer">Cover Letter</summary>
        <div class="mt-3 space-y-2">
          <div><label class="label">Date</label><input v-model="form.coverLetter.date" class="input" /></div>
          <div><label class="label">Recipient</label><input v-model="form.coverLetter.recipient" class="input" /></div>
          <div>
            <label class="label">Body Paragraphs</label>
            <div v-for="(paragraph, idx) in form.coverLetter.body" :key="`cl-${idx}`" class="flex gap-2 mb-2">
              <textarea v-model="form.coverLetter.body[idx]" class="textarea h-20 mb-0" />
              <button class="btn-danger" @click="removeCoverParagraph(idx)">Delete</button>
            </div>
            <button class="btn-secondary" @click="addCoverParagraph">Add Paragraph</button>
          </div>
          <div><label class="label">Closing</label><input v-model="form.coverLetter.closing" class="input" /></div>
        </div>
      </details>

      <div class="card">
        <h2 class="section-title">Preview and Export</h2>
        <div class="space-x-2 mt-2">
          <button class="btn" :disabled="downloading" @click="download('resume')">Download Resume PDF</button>
          <button class="btn" :disabled="downloading" @click="download('coverLetter')">Download Cover Letter PDF</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.card { @apply bg-white border border-gray-200 rounded-lg p-4; }
.section-title { @apply text-lg font-semibold; }
.label { @apply block text-sm font-medium text-gray-700 mb-1; }
.input { @apply w-full mb-2 p-2 border border-gray-300 rounded; }
.textarea { @apply w-full mb-2 p-2 border border-gray-300 rounded; }
.btn { @apply bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded transition disabled:opacity-70 disabled:cursor-not-allowed; }
.btn-secondary { @apply bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-2 rounded transition; }
.btn-danger { @apply bg-red-100 hover:bg-red-200 text-red-700 px-3 py-2 rounded transition text-sm; }
</style>
