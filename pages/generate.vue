<!-- /pages/generate.vue  - plain-JS Nuxt 3 component -->
<script setup>
import { validateGenerationResultContract } from '~/utils/generationResultValidator'

/* Ã¢-â€Ã¢-Â 1. CONFIG + LOGIN REDIRECT Ã¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-Â */
const cfg   = useRuntimeConfig()
const { authFetch, initializeWebSession } = useSessionAuth()
onMounted(async () => {
  if (!(await initializeWebSession())) navigateTo('/login')
})   // evita SSR loop

/* Ã¢-â€Ã¢-Â 2. REACTIVE STATE  Ã¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-Â */
const company  = ref('')
const position = ref('')
const jd       = ref('')
const outputLanguage = ref('English')
const translateJobTitles = ref(false)
//const result   = reactive({ resume:'', coverLetter:'' })
const result   = reactive({ resume:{}, coverLetter:{} })
const entries  = ref([])
const historySearch = ref('')
const historyPage = ref(0)
const historyRequestedPage = ref(0)
const historyCursors = ref([null])
const nextHistoryCursor = ref(null)
const historyError = ref('')
let historyRequestId = 0
let historySearchTimer = null
const errorMessage = ref('')
const successMessage = ref('')
const debugSchemaVersion = ref('')
const isGenerating = ref(false)
const profileCompletion = ref(null)
const minimumRequiredCompletion = ref(50)
const minimumJobDescriptionLength = ref(400)
const isHistoryLoading = ref(false)
const generatedEntryId = ref('')
const showGenerateToast = ref(false)
const copyFeedback = ref('')
let copyFeedbackTimer = null
const confirmDialogOpen = ref(false)
let confirmDialogResolver = null
const ALLOWED_LANGUAGES = ['English', 'Spanish', 'French']
const PDF_I18N = {
  English: {
    email: 'Email',
    phone: 'Phone',
    location: 'Location',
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
    email: 'Correo',
    phone: 'Telefono',
    location: 'Ubicacion',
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
    email: 'Courriel',
    phone: 'Telephone',
    location: 'Localisation',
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

const jdLength = computed(() => String(jd.value || '').trim().length)
const hasGeneratedResult = computed(() => {
  return validateResumeShape(result.resume) && validateCoverLetterShape(result.coverLetter)
})

function readSessionCvLanguage(){
  if (!process.client) return 'English'
  try {
    const raw = localStorage.getItem('user')
    if (!raw) return 'English'
    const user = JSON.parse(raw)
    return ALLOWED_LANGUAGES.includes(user?.cvLanguage) ? user.cvLanguage : 'English'
  } catch {
    return 'English'
  }
}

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

function isObject(value){
  return value && typeof value === 'object' && !Array.isArray(value)
}

function validateResumeShape(resume){
  return isObject(resume)
    && isObject(resume.personalInformation)
    && typeof resume.professionalHeadline === 'string'
    && typeof resume.summary === 'string'
    && isObject(resume.skills)
    && Array.isArray(resume.professionalExperience)
    && Array.isArray(resume.additionalExperience)
    && Array.isArray(resume.education)
    && Array.isArray(resume.awards)
    && Array.isArray(resume.languages)
    && Array.isArray(resume.projects)
}

function validateCoverLetterShape(coverLetter){
  return isObject(coverLetter)
    && typeof coverLetter.date === 'string'
    && typeof coverLetter.recipient === 'string'
    && Array.isArray(coverLetter.body)
    && typeof coverLetter.closing === 'string'
}

/* Ã¢-â€Ã¢-Â 3. HISTORY CRUD Ã¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-Â */
onMounted(loadHistory)
onMounted(() => {
  outputLanguage.value = readSessionCvLanguage()
})
onMounted(loadProfileCompletion)

async function loadProfileCompletion () {
  try {
    const r = await authFetch(`${cfg.public.apiBase}/users/me`)
    if (r?.success && r?.profileCompletion) {
      profileCompletion.value = r.profileCompletion
    }
  } catch {
    // silent fallback: generation endpoint still performs final validation
  }
}
async function loadHistory () {
  historyCursors.value = [null]
  historyPage.value = 0
  return loadHistoryPage(0)
}

async function loadHistoryPage (page) {
  const requestId = ++historyRequestId
  historyRequestedPage.value = page
  isHistoryLoading.value = true
  historyError.value = ''
  try {
    const query = { limit: 10 }
    if (historyCursors.value[page]) query.cursor = historyCursors.value[page]
    if (historySearch.value.trim()) query.search = historySearch.value.trim()
    const r = await authFetch(`${cfg.public.apiBase}/entries/list`, { query })
    if (requestId !== historyRequestId) return
    if (!r.success || !Array.isArray(r.entries)) throw new Error(r.message || 'Unable to load history')
    if (!r.entries.length && page > 0) {
      historyCursors.value = historyCursors.value.slice(0, page)
      await loadHistoryPage(page - 1)
      return
    }
    entries.value = r.entries
    historyPage.value = page
    nextHistoryCursor.value = r.nextCursor || null
  } catch (err) {
    if (requestId === historyRequestId) historyError.value = err?.data?.message || err?.message || 'Unable to load history'
  } finally {
    if (requestId === historyRequestId) isHistoryLoading.value = false
  }
}

function nextHistoryPage () {
  if (!nextHistoryCursor.value || isHistoryLoading.value) return
  const page = historyPage.value + 1
  historyCursors.value = [...historyCursors.value.slice(0, page), nextHistoryCursor.value]
  loadHistoryPage(page)
}

function previousHistoryPage () {
  if (historyPage.value > 0 && !isHistoryLoading.value) loadHistoryPage(historyPage.value - 1)
}

watch(historySearch, () => {
  historyRequestId += 1
  isHistoryLoading.value = true
  clearTimeout(historySearchTimer)
  historySearchTimer = setTimeout(loadHistory, 350)
})

onBeforeUnmount(() => {
  historyRequestId += 1
  clearTimeout(historySearchTimer)
})
async function remove(id){
  if (!(await askDeleteConfirmation())) return
  await authFetch(`${cfg.public.apiBase}/entries/delete`,{
    method:'POST', body:{ id }
  })
  await loadHistoryPage(historyPage.value)
}

function askDeleteConfirmation(){
  return new Promise((resolve) => {
    confirmDialogResolver = resolve
    confirmDialogOpen.value = true
  })
}

function onConfirmDialogYes(){
  confirmDialogOpen.value = false
  if (confirmDialogResolver) {
    confirmDialogResolver(true)
    confirmDialogResolver = null
  }
}

function onConfirmDialogNo(){
  confirmDialogOpen.value = false
  if (confirmDialogResolver) {
    confirmDialogResolver(false)
    confirmDialogResolver = null
  }
}

function openEditor(id){
  navigateTo(`/editor/${id}`)
}

function formatHistoryDate(value){
  if (!value) return ''
  try {
    return new Date(value).toLocaleString()
  } catch {
    return String(value)
  }
}

function getLanguageBadgeClass(language){
  if (language === 'Spanish') return 'lang-badge lang-es'
  if (language === 'French') return 'lang-badge lang-fr'
  return 'lang-badge lang-en'
}

function normalizeText(value){
  return String(value || '').trim()
}

function getContactSummary(resume){
  if (!resume?.personalInformation) return ''
  const pi = resume.personalInformation
  const list = []
  if (normalizeText(pi.email)) list.push(`Email: ${pi.email}`)
  if (normalizeText(pi.phone)) list.push(`Phone: ${pi.phone}`)
  if (normalizeText(pi.location)) list.push(`Location: ${pi.location}`)
  if (normalizeText(pi.linkedin)) list.push(`LinkedIn: ${pi.linkedin}`)
  if (normalizeText(pi.github)) list.push(`GitHub: ${pi.github}`)
  return list.join(' | ')
}

function getSkillsPreview(resume){
  if (!resume?.skills || typeof resume.skills !== 'object') return []
  return Object.entries(resume.skills).slice(0, 4)
}

function valueToText(value){
  if (value === null || value === undefined) return ''
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return normalizeText(value)
  }
  if (Array.isArray(value)) {
    return value.map(valueToText).filter(Boolean).join(', ')
  }
  if (typeof value === 'object') {
    if (normalizeText(value.name)) return normalizeText(value.name)
    if (normalizeText(value.title)) return normalizeText(value.title)
    if (normalizeText(value.label)) return normalizeText(value.label)
    const compact = Object.values(value).map(valueToText).filter(Boolean)
    return compact.join(' | ')
  }
  return ''
}

function pushIfText(lines, label, value){
  const text = valueToText(value)
  if (!text) return
  if (!label) {
    lines.push(text)
    return
  }
  if (label.trim() === '-') {
    lines.push(`- ${text}`)
    return
  }
  lines.push(`${label}: ${text}`)
}

function formatResumePlainText(resume){
  if (!resume || typeof resume !== 'object') return ''
  const lines = []
  const pi = resume.personalInformation || {}

  pushIfText(lines, '', pi.name)
  pushIfText(lines, '', resume.professionalHeadline)
  pushIfText(lines, '', getContactSummary(resume))
  if (lines.length) lines.push('')

  pushIfText(lines, 'Summary', resume.summary)

  if (resume.skills && typeof resume.skills === 'object' && Object.keys(resume.skills).length) {
    lines.push('', 'Skills')
    Object.entries(resume.skills).forEach(([category, list]) => {
      if (Array.isArray(list) && list.length) {
        lines.push(`${category}: ${list.filter(Boolean).join(', ')}`)
      }
    })
  }

  const appendExperienceList = (title, list) => {
    if (!Array.isArray(list) || !list.length) return
    lines.push('', title)
    list.forEach((exp) => {
      if (!exp || typeof exp !== 'object') return
      const header = [normalizeText(exp.title), normalizeText(exp.company)].filter(Boolean).join(' - ')
      pushIfText(lines, '', header)
      const meta = [normalizeText(exp.location), normalizeText(exp.startDate), normalizeText(exp.endDate)].filter(Boolean).join(' | ')
      pushIfText(lines, '', meta)
      if (Array.isArray(exp.responsibilities)) {
        exp.responsibilities.forEach((r) => pushIfText(lines, '-', r))
      }
      if (Array.isArray(exp.technologies) && exp.technologies.length) {
        const technologies = exp.technologies.map(valueToText).filter(Boolean).join(', ')
        if (technologies) lines.push(`Technologies: ${technologies}`)
      }
      lines.push('')
    })
  }

  appendExperienceList('Professional Experience', resume.professionalExperience)
  appendExperienceList('Additional Experience', resume.additionalExperience)

  if (Array.isArray(resume.education) && resume.education.length) {
    lines.push('', 'Education')
    resume.education.forEach((ed) => {
      if (!ed || typeof ed !== 'object') return
      const header = [normalizeText(ed.degree), normalizeText(ed.institution)].filter(Boolean).join(' - ')
      pushIfText(lines, '', header)
      const meta = [normalizeText(ed.location), normalizeText(ed.startDate), normalizeText(ed.endDate)].filter(Boolean).join(' | ')
      pushIfText(lines, '', meta)
    })
  }

  if (Array.isArray(resume.awards) && resume.awards.length) {
    lines.push('', 'Awards')
    resume.awards.forEach((a) => pushIfText(lines, '-', a))
  }

  if (Array.isArray(resume.languages) && resume.languages.length) {
    lines.push('', 'Languages')
    resume.languages.forEach((l) => pushIfText(lines, '-', l))
  }

  if (Array.isArray(resume.projects) && resume.projects.length) {
    lines.push('', 'Projects')
    resume.projects.forEach((project) => {
      if (!project || typeof project !== 'object') return
      pushIfText(lines, '', project.name)
      if (Array.isArray(project.description)) {
        project.description.forEach((d) => pushIfText(lines, '-', d))
      }
    })
  }

  return lines.filter((line, idx, arr) => {
    if (line !== '') return true
    return idx > 0 && arr[idx - 1] !== ''
  }).join('\n')
}

function formatCoverLetterPlainText(coverLetter){
  if (!coverLetter || typeof coverLetter !== 'object') return ''
  const lines = []
  pushIfText(lines, '', coverLetter.date)
  pushIfText(lines, '', coverLetter.recipient)
  if (Array.isArray(coverLetter.body)) {
    coverLetter.body.forEach((p) => {
      const text = normalizeText(p)
      if (!text) return
      if (lines.length) lines.push('')
      lines.push(text)
    })
  }
  pushIfText(lines, '', coverLetter.closing)
  return lines.join('\n')
}

function scrollToGenerateForm(){
  if (!process.client) return
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

async function copyGenerated(kind){
  if (!process.client || !navigator?.clipboard?.writeText) {
    errorMessage.value = 'Copy is not available in this browser.'
    return
  }
  const text = kind === 'resume'
    ? formatResumePlainText(result.resume)
    : formatCoverLetterPlainText(result.coverLetter)
  if (!text) {
    errorMessage.value = 'Nothing to copy.'
    return
  }
  try {
    await navigator.clipboard.writeText(text)
    copyFeedback.value = kind === 'resume' ? 'Resume copied' : 'Cover letter copied'
    if (copyFeedbackTimer) clearTimeout(copyFeedbackTimer)
    copyFeedbackTimer = setTimeout(() => { copyFeedback.value = '' }, 1800)
  } catch {
    errorMessage.value = 'Failed to copy text.'
  }
}

/* Ã¢-â€Ã¢-Â 4. GENERATE & SAVE Ã¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-Â */
async function generate () {
  if (isGenerating.value) return
  if (jdLength.value < minimumJobDescriptionLength.value) {
    errorMessage.value = `Job description must be at least ${minimumJobDescriptionLength.value} characters. Current length: ${jdLength.value}.`
    return
  }
  if (profileCompletion.value && profileCompletion.value.percent < minimumRequiredCompletion.value) {
    const missing = Array.isArray(profileCompletion.value.missing) ? profileCompletion.value.missing.join(', ') : ''
    errorMessage.value = `Your profile is ${profileCompletion.value.percent}% complete. Minimum required is ${minimumRequiredCompletion.value}%.${missing ? ` Missing: ${missing}.` : ''}`
    return
  }
  isGenerating.value = true
  errorMessage.value = ''
  successMessage.value = ''
  debugSchemaVersion.value = ''
  try {
    const g = await authFetch(`${cfg.public.apiBase}/users/generate`,{
      method:'POST', body:{ jobDescription: jd.value, outputLanguage: outputLanguage.value, translateJobTitles: translateJobTitles.value }
    })
    if (!g.success) {
      errorMessage.value = g.message || 'Failed to generate documents'
      return
    }
    const contractValidation = validateGenerationResultContract({
      schemaVersion: g.schemaVersion,
      resume: g.resume,
      coverLetter: g.coverLetter
    })
    if (!contractValidation.valid) {
      errorMessage.value = `Generated documents do not match strict-core contract: ${contractValidation.errors[0] || 'unknown error'}`
      return
    }
    debugSchemaVersion.value = g.schemaVersion || ''
    result.resume = g.resume
    result.coverLetter = g.coverLetter

    const addEntryResponse = await authFetch(`${cfg.public.apiBase}/entries/add`,{
      method:'POST',
      body:{
        company:company.value, position:position.value,
        jobDescription: jd.value,
        resume:g.resume, coverLetter:g.coverLetter,
        cvLanguage: outputLanguage.value
      }
    })
    generatedEntryId.value = addEntryResponse?.entry?._id || ''
    showGenerateToast.value = true
    setTimeout(() => { showGenerateToast.value = false }, 2200)
    successMessage.value = 'Documents generated successfully.'
    await loadHistory()
  } catch (err) {
    const backendMessage = err?.data?.message || err?.message || 'Failed to generate documents'
    if (err?.data?.code === 'PROFILE_INCOMPLETE') {
      if (err?.data?.profileCompletion) {
        profileCompletion.value = err.data.profileCompletion
      }
      if (err?.data?.minimumRequired) {
        minimumRequiredCompletion.value = err.data.minimumRequired
      }
      const missing = Array.isArray(err?.data?.profileCompletion?.missing)
        ? err.data.profileCompletion.missing.join(', ')
        : ''
      errorMessage.value = `${backendMessage}${missing ? ` Missing: ${missing}.` : ''}`
    } else if (err?.data?.code === 'JOB_DESCRIPTION_TOO_SHORT') {
      if (typeof err?.data?.minimumRequired === 'number') {
        minimumJobDescriptionLength.value = err.data.minimumRequired
      }
      errorMessage.value = backendMessage
    } else {
      errorMessage.value = backendMessage
    }
  } finally {
    isGenerating.value = false
  }
}

/* Ã¢-â€Ã¢-Â 5. PDF GENERATION  - pure json, ATS-safe  Ã¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-Â */
function sanitizeFilePart(value){
  return String(value || '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^\w-]/g, '')
}

async function download(kind, obj, languageOverride, fileCompany, filePosition){
  const isValid = kind === 'resume'
    ? validateResumeShape(obj)
    : validateCoverLetterShape(obj)

  if (!isValid) {
    errorMessage.value = `The ${kind} data is invalid and cannot be exported.`
    return
  }

  const { jsPDF } = await import('jspdf')        // lazy-client
  const docType = kind==='resume' ? 'resume' : 'coverLetter'
  const languageToUse = ALLOWED_LANGUAGES.includes(languageOverride) ? languageOverride : outputLanguage.value
  const resolvedCompany = sanitizeFilePart(fileCompany || company.value) || 'cv'
  const resolvedPosition = sanitizeFilePart(filePosition || position.value) || 'document'
  makePdf(jsPDF, docType, obj, languageToUse, resolvedCompany, resolvedPosition)
}

function makePdf_oldV(jsPDF, docTitle, md){
  /* Ã¢Å¾Å   quick markdown Ã¢â€¡â€™ plain-text with metadata */
  let txt = md
    .replace(/\*\*(.+?)\*\*/g,'$1')          // **bold** Ã¢â€ â€™ plain
    .replace(/^\s*[-*] /gm,'- ')             // bullets
    .replace(/\[(.*?)\]\((.*?)\)/g,'$1 ($2)')// links
    .replace(/^---$/gm,'')                   // hr
    .trim()

  const doc = new jsPDF({ unit:'pt', format:'a4' })

  const M=48, WRAP=515, H=842
  let y=64

  /* Ã¢Å¾â€¹  header block Ã¢â‚¬Â¦ first 2 non-empty lines = name & tagline */
  const lines = txt.split('\n')

  //const name    = (lines.shift() || '').trim()

  let name = '';
  while (lines.length && (!name.toLowerCase().includes('personal information'))) {
    name = lines.shift().trim()
  }

  let tagline = (lines.shift() || '').trim()

  if (tagline.includes(':')) {
    tagline = tagline.split(':')[1].trimStart()
  }

  //doc.setFont('Helvetica','bold').setFontSize(20).text(name, M, 40)
  //doc.setFont('Helvetica','normal').setFontSize(12).text(tagline, M, 60)
  doc.setFont('Helvetica','bold').setFontSize(20).text(tagline, M, 40)
  y = 80

  /* Ã¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-Â contacto: salto por campo Ã¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-Â */
  const contact = []
  while (lines.length && lines[0].trim()) {
    contact.push(lines.shift().trim())
  }
  lines.shift() // blank line

  /* Ã¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-Â sin acabar contacto buscarmos Professional Headline Ã¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-Â */


  const tagProfessionalHeadline    = (lines.shift() || '').trim()
  let ProfessionalHeadline = (lines.shift() || '').trim()
  doc.setFont('Helvetica').setFontSize(14).text(ProfessionalHeadline, M, 60)
  y += 14

  /* Ã¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-Â */
  // Asocia claves con valores
  const fields = contact.map(l => {
    const lower = l.toLowerCase()
    if (lower.includes('location')) return ['Location', l.split(':')[1].trim()]
    if (lower.includes('phone'))    return ['Phone',    l.split(':')[1].trim()]
    if (lower.includes('email'))    return ['Email',    l.split(':')[1].trim()]
    if (lower.includes('linkedin')){
      if( l.split(':').length >= 3 ){
        return ['LinkedIn', l.split(':')[1].trim()+":"+l.split(':')[2].trim()]
      }else if( l.split(':').length == 2 ){
        return ['LinkedIn', 'https://www.' + l.split(':')[1].trim()]
      }else{
        return ['LinkedIn', '' ]
      }
    } 
    if (lower.includes('github'))   return ['GitHub',   l.split(':')[1].trim()]
    return [l.split(':')[0].trim(), l.split(':')[1].trim()]
  })

  doc.setFont('Times', 'normal').setFontSize(11)

  let line = ''
  let lineWidth = 0

  fields.forEach(([label, value], idx) => {
    const entry = `${label}: ${value}`
    const sep = line ? '   -   ' : ''
    const test = line + sep + entry
    const testWidth = doc.getTextWidth(test)

    if (testWidth > WRAP) {
      if (line) {
        doc.text(line, M, y)
        y += 14
      }
      line = entry
      lineWidth = doc.getTextWidth(entry)
    } else {
      line += sep + entry
      lineWidth = testWidth
    }
  })

  // ÃƒÅ¡ltima lÃƒÂ­nea pendiente
  if (line) {
    doc.text(line, M, y)
    y += 14
  }

  doc.setLineWidth(1).line(M, y+4, M+WRAP, y+4)
  y += 24

  /* Ã¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-ÂÃ¢-Â */

  /* Ã¢Å¾Å’  iterate rest: treat known headings & bullets            */
  const sectionRx = /^(Summary|Skills|Professional Experience|Education|Languages|Awards|Projects)$/i

  const sectionsWithSubBlocks = ['Professional Experience', 'Education', 'Projects']
  let currentSection = ''
  let newBlock = false

  while (lines.length) {
    if (y > H - M) { doc.addPage(); y = 48 }

    const raw = lines.shift()
    if (!raw) {
      y += 8
      if (sectionsWithSubBlocks.includes(currentSection)) {
        newBlock = true  // activar solo si estamos en secciones con sub-bloques
      }
      continue
    }

    //const l = raw.trimEnd()
    const l = raw.trim()

    // Ã¢Â¬â€º Encabezado de secciÃƒÂ³n
    if (sectionRx.test(l)) {
      currentSection = l.trim()
      doc.setFont('Helvetica', 'bold').setFontSize(14).text(currentSection, M, y)
      y += 6
      doc.setLineWidth(0.6).line(M, y, M + WRAP, y)
      y += 18
      doc.setFont('Times', 'normal').setFontSize(11)
      newBlock = true  // posible nuevo bloque si entra en los permitidos
      continue
    }

    const indent = l.startsWith('- ') ? 12 : 0
    const wrapped = doc.splitTextToSize(l, WRAP - indent)

    wrapped.forEach((w, i) => {
      if (y > H - M) { doc.addPage(); y = 48 }

      // Negrita solo si estamos en secciones permitidas y es primera lÃƒÂ­nea del bloque
      if (newBlock && i === 0 && sectionsWithSubBlocks.includes(currentSection)) {
        doc.setFont('Helvetica', 'bold')
      } else {
        doc.setFont('Times', 'normal')
      }

      doc.text(w, M + indent, y)
      y += 14
    })

    newBlock = false
  }

  doc.save(`${company.value}_${position.value}_${docTitle}.pdf`)
}

function makePdf(jsPDF, docType, data, language = 'English', fileCompany = 'cv', filePosition = 'document'){
  const doc = new jsPDF({ unit:'pt', format:'a4' })
  const M=48, WRAP=515, H=842
  let y=64
  const labels = getPdfLabels(language)

  function sanitizePdfText(value){
    return String(value ?? '')
      .replace(/\u00A0/g, ' ')
      .replace(/[→⇒➜➤]/g, '->')
      .replace(/[✓✔]/g, '-')
      .replace(/…/g, '...')
  }

  function addTextBlock(txt, font='Times', style='normal', size=11, indent=0){
    if (!txt) return y
    doc.setFont(font, style).setFontSize(size)
    const lines = doc.splitTextToSize(sanitizePdfText(txt), WRAP - indent)
    lines.forEach(l=>{
      if(y > H - 62){ doc.addPage(); y = 64 }
      doc.text(l, M+indent, y) 
      y += 14
    })
    return y
  }

  function addSectionHeader(title){
    doc.setFont('Helvetica','bold').setFontSize(14).text(title, M, y)
    y+=6
    doc.setLineWidth(0.6).line(M, y, M+WRAP, y)
    y+=18
  }

  if(docType==='resume'){
    // Name
    doc.setFont('Helvetica','bold').setFontSize(20)
    doc.text(sanitizePdfText(data.personalInformation?.name || ""), M, y)
    y+=24

    // Professional Headline
    doc.setFont('Helvetica','normal').setFontSize(14)
    doc.text(sanitizePdfText(data.professionalHeadline || ""), M, y)
    y+=24

    // Contact in one line
    doc.setFont('Times','normal').setFontSize(11)
    const githubValue = String(data.personalInformation?.github || "").trim()
    const contact = [
      `${labels.email}: ${data.personalInformation?.email || ""}`,
      `${labels.phone}: ${data.personalInformation?.phone || ""}`,
      `${labels.location}: ${data.personalInformation?.location || ""}`,
      `LinkedIn: ${data.personalInformation?.linkedin || ""}`,
      ...(githubValue ? [`GitHub: ${githubValue}`] : [])
    ].filter(Boolean).join("   \u2022   ")
    y = addTextBlock(contact)
    y+=10
    doc.setLineWidth(1).line(M, y, M+WRAP, y)
    y+=20

    // Summary
    if(data.summary){
      addSectionHeader(labels.summary)
      y = addTextBlock(data.summary)
      y+=10
    }

    // Skills
    if(data.skills){
      addSectionHeader(labels.skills)
      Object.keys(data.skills).forEach(cat=>{
        y = addTextBlock(cat+": "+data.skills[cat].join(", "))
      })
      y+=10
    }

    // Professional Experience
    if(data.professionalExperience){
      addSectionHeader(labels.professionalExperience)
      data.professionalExperience.forEach(exp=>{
        doc.setFont('Helvetica','bold').setFontSize(12).text(exp.title, M, y); y+=14
        doc.setFont('Times','italic').setFontSize(11)
        y = addTextBlock(`${exp.company}, ${exp.location} (${exp.modality})  ${exp.startDate} \u2013 ${exp.endDate}`)
        exp.responsibilities.forEach(r=>{
          y = addTextBlock("\u2022 "+r,'Times','normal',11,12)
        })
        if(exp.technologies?.length){
          y = addTextBlock(`${labels.technologies}: `+exp.technologies.join(", "),
                           'Times','italic',11,12)
        }
        y+=12
      })
    }

    // Additional Experience
    if(data.additionalExperience?.length){
      addSectionHeader(labels.additionalExperience)
      data.additionalExperience.forEach(item=>{
        y = addTextBlock(item,'Times','normal',11,12)
      })
      y+=12
    }

    // Education
    if(data.education){
      addSectionHeader(labels.education)
      data.education.forEach(ed=>{
        doc.setFont('Helvetica','bold').setFontSize(12).text(ed.degree,M,y); y+=14
        doc.setFont('Times','italic').setFontSize(11)
        y = addTextBlock(`${ed.school}, ${ed.location} ${ed.year}`)
        y+=12
      })
    }

    // Awards
    if(data.awards?.length){
      addSectionHeader(labels.awards)
      data.awards.forEach(a=>{
        y = addTextBlock(`${a.title} \u2013 ${a.issuer} (${a.date})`)
      })
      y+=12
    }

    // Languages
    if(data.languages?.length){
      addSectionHeader(labels.languages)
      y = addTextBlock(data.languages.map(l=>`${l.name}: ${l.level}`).join(" \u2022 "))
      y+=12
    }

    // Projects
    if(data.projects?.length){
      addSectionHeader(labels.projects)
      data.projects.forEach(p=>{
        doc.setFont('Helvetica','bold').setFontSize(12).text(p.name,M,y); y+=14
        doc.setFont('Times','italic').setFontSize(11)
        y = addTextBlock(`${p.role} \u2013 ${p.date}`)
        y = addTextBlock(p.description)
        y+=12
      })
    }

  } else {
    // Cover Letter
    doc.setFont('Times','normal').setFontSize(11)
    y = addTextBlock(`${data.date}`)
    y+=20
    const recipient = localizeRecipient(data.recipient, labels)
    y = addTextBlock(`${labels.dear} ${recipient},`)
    y+=20
    data.body.forEach(p=>{ y = addTextBlock(p); y+=20 })
    y = addTextBlock(localizeClosing(data.closing, labels))
  }

  const fileSuffix = docType === 'resume' ? 'RESUME' : 'COVER_LETTER'
  doc.save(`${fileCompany}_${filePosition}_${fileSuffix}.pdf`)
}



</script>

<template>
<div class="mx-auto max-w-5xl space-y-6">
  <div class="space-y-2">
    <h1 class="text-2xl font-bold text-slate-900">Generate ATS-friendly Resume &amp; Cover Letter</h1>
    <p class="text-sm text-slate-600">Fill job target details, paste the job description, and generate tailored documents.</p>
  </div>

  <InlineNotice :message="errorMessage" type="error" />
  <InlineNotice :message="successMessage" type="success" />

  <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="text-sm font-semibold text-slate-900">Generation Status</h2>
        <p class="text-xs text-slate-500">Profile and contract readiness</p>
      </div>
      <p v-if="debugSchemaVersion" class="text-xs text-slate-500">
        schemaVersion: {{ debugSchemaVersion }}
      </p>
    </div>
    <div class="mt-3 grid gap-3 md:grid-cols-2">
      <div class="rounded-lg border p-3" :class="profileCompletion && profileCompletion.percent >= minimumRequiredCompletion ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'">
        <p class="text-xs uppercase tracking-wide text-slate-500">Profile Completion</p>
        <p class="text-sm font-semibold text-slate-800">
          {{ profileCompletion ? `${profileCompletion.percent}%` : 'Not loaded' }}
          <span class="font-normal"> (minimum {{ minimumRequiredCompletion }}%)</span>
        </p>
      </div>
      <div class="rounded-lg border p-3" :class="jdLength >= minimumJobDescriptionLength ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'">
        <p class="text-xs uppercase tracking-wide text-slate-500">Job Description</p>
        <p class="text-sm font-semibold text-slate-800">
          {{ jdLength }} / {{ minimumJobDescriptionLength }} characters
        </p>
      </div>
    </div>
  </section>

  <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <h2 class="text-sm font-semibold text-slate-900">Job Target</h2>
    <div class="mt-3 grid gap-3 md:grid-cols-2">
      <div>
        <label class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Company</label>
        <input v-model="company" placeholder="Company" class="input">
      </div>
      <div>
        <label class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Position</label>
        <input v-model="position" placeholder="Position" class="input">
      </div>
    </div>
    <div class="mt-3 md:max-w-xs">
      <label class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Language</label>
      <select v-model="outputLanguage" class="input mb-0">
        <option>English</option>
        <option>Spanish</option>
        <option>French</option>
      </select>
    </div>
    <div class="mt-3">
      <label class="inline-flex items-start gap-2 text-sm text-slate-700">
        <input v-model="translateJobTitles" type="checkbox" class="mt-0.5">
        <span>
          Translate job titles to selected language
          <span class="block text-xs text-slate-500">Company names stay unchanged.</span>
        </span>
      </label>
    </div>

    <div class="mt-5">
      <div class="mb-1 flex items-center justify-between gap-2">
        <label class="block text-xs font-semibold uppercase tracking-wide text-slate-500">Job Description</label>
        <span class="text-xs font-medium" :class="jdLength >= minimumJobDescriptionLength ? 'text-emerald-700' : 'text-amber-700'">
          {{ jdLength }} / {{ minimumJobDescriptionLength }}
        </span>
      </div>
      <textarea v-model="jd" placeholder="Paste the job description" class="textarea h-44 mb-0"/>
    </div>

    <div class="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <h2 class="text-sm font-semibold text-slate-900">Actions</h2>
      <p class="mt-1 text-xs text-slate-500">Generate and export current results.</p>
      <button class="btn mt-4 inline-flex w-full items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed" :disabled="isGenerating" @click="generate">
        <svg v-if="isGenerating" class="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
          <path class="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        <span>{{ isGenerating ? 'Generating...' : 'Generate' }}</span>
      </button>
      <div v-if="hasGeneratedResult" class="mt-3 grid gap-2 sm:grid-cols-2">
        <button class="action-btn action-primary" @click="download('resume', result.resume)">CV PDF</button>
        <button class="action-btn action-primary" @click="download('coverLetter', result.coverLetter)">CL PDF</button>
        <button class="action-btn action-neutral sm:col-span-2" :disabled="!generatedEntryId" @click="openEditor(generatedEntryId)">Edit</button>
      </div>
    </div>
  </section>

  <section v-if="hasGeneratedResult" class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <div class="mb-3 flex items-center justify-between gap-2">
      <h3 class="text-base font-semibold text-slate-900">Latest Generated Result</h3>
      <span class="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">Ready</span>
    </div>
    <div class="space-y-3">
      <div class="rounded-md border border-slate-200 bg-slate-50 p-3">
        <div class="flex items-center justify-between gap-2">
          <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Resume</h4>
          <button class="copy-btn" @click="copyGenerated('resume')">
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" stroke-width="1.8" />
              <rect x="4" y="4" width="11" height="11" rx="2" stroke="currentColor" stroke-width="1.8" />
            </svg>
            <span>Copy</span>
          </button>
        </div>
        <pre class="plain-block">{{ formatResumePlainText(result.resume) }}</pre>
      </div>
      <div class="rounded-md border border-slate-200 bg-slate-50 p-3">
        <div class="flex items-center justify-between gap-2">
          <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Cover Letter</h4>
          <button class="copy-btn" @click="copyGenerated('cover')">
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" stroke-width="1.8" />
              <rect x="4" y="4" width="11" height="11" rx="2" stroke="currentColor" stroke-width="1.8" />
            </svg>
            <span>Copy</span>
          </button>
        </div>
        <pre class="plain-block">{{ formatCoverLetterPlainText(result.coverLetter) }}</pre>
      </div>
    </div>
  </section>

  <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <div class="mb-3 flex items-center justify-between gap-2">
      <h3 class="text-lg font-semibold text-slate-900">History</h3>
      <span class="text-xs text-slate-500">Newest first</span>
    </div>
    <div class="mb-3">
      <label class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Filter history</label>
      <input
        v-model="historySearch"
        class="input mb-0"
        placeholder="Search by company, position, or language"
      >
    </div>

    <div v-if="isHistoryLoading" class="space-y-3">
      <div v-for="n in 3" :key="`history-skeleton-${n}`" class="animate-pulse rounded-lg border border-slate-200 p-3">
        <div class="h-4 w-1/2 rounded bg-slate-200"></div>
        <div class="mt-2 h-3 w-1/3 rounded bg-slate-200"></div>
        <div class="mt-3 h-8 rounded bg-slate-200"></div>
      </div>
    </div>

    <div v-else-if="historyError" class="rounded-lg border border-red-200 bg-red-50 p-5 text-center">
      <p class="text-sm text-red-700">{{ historyError }}</p>
      <button class="action-btn action-neutral mt-3" @click="loadHistoryPage(historyRequestedPage)">Try again</button>
    </div>
    <div v-else-if="!entries.length && historySearch.trim()" class="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
      <p class="text-sm font-medium text-slate-700">No matching results.</p>
      <p class="mt-1 text-xs text-slate-500">Try another search term.</p>
    </div>
    <div v-else-if="!entries.length" class="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
      <p class="text-sm font-medium text-slate-700">No generated documents yet.</p>
      <p class="mt-1 text-xs text-slate-500">Complete the form above and click Generate to create your first CV.</p>
      <button class="btn mt-3" @click="scrollToGenerateForm">Go to Generate</button>
    </div>
    <div v-else class="space-y-3">
      <article
        v-for="e in entries"
        :key="e._id"
        class="rounded-lg border p-3 transition"
        :class="generatedEntryId === e._id ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-white'"
      >
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p class="text-sm font-semibold text-slate-900">{{ e.company }} | {{ e.position }}</p>
            <p class="text-xs text-slate-500">{{ formatHistoryDate(e.createdAt) }}</p>
            <span :class="getLanguageBadgeClass(e.cvLanguage)">{{ e.cvLanguage || 'English' }}</span>
          </div>
          <div class="grid w-full gap-2 sm:w-auto sm:grid-cols-4">
            <button class="action-btn action-primary" @click="download('resume', e.resume, e.cvLanguage, e.company, e.position)">CV PDF</button>
            <button class="action-btn action-primary" @click="download('coverLetter', e.coverLetter, e.cvLanguage, e.company, e.position)">CL PDF</button>
            <button class="action-btn action-neutral" @click="openEditor(e._id)">Edit</button>
            <button class="action-btn action-danger" @click="remove(e._id)">Delete</button>
          </div>
        </div>
        <details class="mt-2">
          <summary class="cursor-pointer text-xs font-medium text-blue-700">Show</summary>
          <div class="mt-3 space-y-3">
            <div class="rounded-md border border-slate-200 bg-slate-50 p-3">
              <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Resume</h4>
              <pre class="plain-block">{{ formatResumePlainText(e.resume) }}</pre>
            </div>
            <div class="rounded-md border border-slate-200 bg-slate-50 p-3">
              <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Cover Letter</h4>
              <pre class="plain-block">{{ formatCoverLetterPlainText(e.coverLetter) }}</pre>
            </div>
            <div class="rounded-md border border-slate-200 bg-slate-50 p-3">
              <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Job Description</h4>
              <pre class="plain-block">{{ e.jobDescription || '' }}</pre>
            </div>
          </div>
        </details>
      </article>
    </div>
    <div v-if="!historyError && (historyPage > 0 || nextHistoryCursor)" class="mt-4 flex items-center justify-between gap-3">
      <button class="action-btn action-neutral" :disabled="historyPage === 0 || isHistoryLoading" @click="previousHistoryPage">Previous</button>
      <span class="text-sm text-slate-600">Page {{ historyPage + 1 }}</span>
      <button class="action-btn action-neutral" :disabled="!nextHistoryCursor || isHistoryLoading" @click="nextHistoryPage">Next</button>
    </div>
  </section>

  <transition name="fade">
    <div v-if="showGenerateToast" class="generate-toast">Generated and saved to history.</div>
  </transition>
  <transition name="fade">
    <div v-if="copyFeedback" class="copy-toast">{{ copyFeedback }}</div>
  </transition>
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
.input { @apply w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100; }
.textarea { @apply w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100; }
.btn { @apply rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700; }
.action-btn { @apply rounded-lg border px-3 py-2 text-sm font-medium transition; min-width: 88px; }
.action-primary { @apply border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100; }
.action-neutral { @apply border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100; }
.action-danger { @apply border-red-200 bg-red-50 text-red-700 hover:bg-red-100; }
.lang-badge { @apply mt-2 inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium; }
.lang-en { @apply bg-blue-50 text-blue-700; }
.lang-es { @apply bg-amber-50 text-amber-700; }
.lang-fr { @apply bg-violet-50 text-violet-700; }
.json-block { @apply mt-1 rounded-md bg-slate-50 p-2 text-xs text-slate-700 whitespace-pre-wrap; }
.plain-block {
  @apply mt-2 text-sm text-slate-700 whitespace-pre-wrap;
  font-family: inherit;
  margin: 0.5rem 0 0;
}
.generate-toast { @apply fixed right-4 top-20 z-50 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white shadow-lg; }
.copy-btn { @apply inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100; }
.copy-toast { @apply fixed right-4 top-32 z-50 rounded-lg bg-slate-800 px-3 py-2 text-xs font-medium text-white shadow-lg; }
.fade-enter-active, .fade-leave-active { transition: opacity .2s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>

