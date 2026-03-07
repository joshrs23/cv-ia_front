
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
const saveState = ref('saved')
const autosaveEnabled = ref(true)
const confirmDialogOpen = ref(false)
let confirmDialogResolver = null

const ALLOWED_LANGUAGES = ['English', 'Spanish', 'French']
const DATE_YYYY_MM = /^\d{4}-(0[1-9]|1[0-2])$/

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

const form = reactive({
  id: '',
  company: '',
  position: '',
  cvLanguage: 'English',
  resume: {},
  coverLetter: {}
})

const skillDrafts = reactive({})
const skillCategoryDraft = reactive({ value: '' })
const techDrafts = reactive({})
const responsibilityDrafts = reactive({})
const fieldErrors = reactive({})
const draftSnapshot = ref('')
let autosaveTimer = null

const saveStateLabel = computed(() => {
  if (saveState.value === 'saving') return 'Saving...'
  if (saveState.value === 'unsaved') return 'Unsaved changes'
  if (saveState.value === 'error') return 'Save failed'
  return 'Saved'
})

const errorSummary = computed(() => Object.entries(fieldErrors).map(([field, message]) => ({ field, message })))

const hasUnsavedChanges = computed(() => {
  if (!draftSnapshot.value) return false
  return JSON.stringify(getPayload()) !== draftSnapshot.value
})

const resumePreview = computed(() => {
  const pi = form.resume.personalInformation || {}
  const experiences = Array.isArray(form.resume.professionalExperience) ? form.resume.professionalExperience : []
  const topExp = experiences.slice(0, 2).map((exp) => `${exp.title || ''} @ ${exp.company || ''}`).filter(Boolean)
  return {
    name: pi.name || '',
    contact: [pi.email, pi.phone, pi.location].filter(Boolean).join(' | '),
    headline: form.resume.professionalHeadline || '',
    summary: form.resume.summary || '',
    topExp
  }
})

const coverPreview = computed(() => ({
  date: form.coverLetter?.date || '',
  recipient: form.coverLetter?.recipient || '',
  body: Array.isArray(form.coverLetter?.body) ? form.coverLetter.body : [],
  closing: form.coverLetter?.closing || ''
}))

function setFieldError(path, message) {
  fieldErrors[path] = message
}

function clearFieldError(path) {
  delete fieldErrors[path]
}

function validateCompanyMeta() {
  clearFieldError('company')
  clearFieldError('position')
  if (!String(form.company || '').trim()) setFieldError('company', 'Company is required.')
  if (!String(form.position || '').trim()) setFieldError('position', 'Position is required.')
}

function validatePersonalInfo() {
  const pi = form.resume.personalInformation || {}
  ;['name', 'email', 'phone', 'location'].forEach((key) => clearFieldError(`personalInformation.${key}`))
  if (!String(pi.name || '').trim()) setFieldError('personalInformation.name', 'Name is required.')
  if (!String(pi.email || '').trim()) setFieldError('personalInformation.email', 'Email is required.')
  if (!String(pi.phone || '').trim()) setFieldError('personalInformation.phone', 'Phone is required.')
  if (!String(pi.location || '').trim()) setFieldError('personalInformation.location', 'Location is required.')
}

function validateHeadlineSummary() {
  clearFieldError('professionalHeadline')
  clearFieldError('summary')
  if (!String(form.resume.professionalHeadline || '').trim()) setFieldError('professionalHeadline', 'Professional headline is required.')
  if (!String(form.resume.summary || '').trim()) setFieldError('summary', 'Summary is required.')
}

function validateSkills() {
  clearFieldError('skills')
  const skills = form.resume.skills || {}
  const categories = Object.keys(skills)
  if (!categories.length) {
    setFieldError('skills', 'Add at least one skills category.')
    return
  }
  const hasAtLeastOneSkill = categories.some((key) => Array.isArray(skills[key]) && skills[key].length > 0)
  if (!hasAtLeastOneSkill) setFieldError('skills', 'Add at least one skill chip.')
}

function validateExperience() {
  clearFieldError('professionalExperience')
  const list = Array.isArray(form.resume.professionalExperience) ? form.resume.professionalExperience : []
  if (!list.length) {
    setFieldError('professionalExperience', 'Add at least one experience.')
    return
  }
  list.forEach((exp, idx) => {
    clearFieldError(`professionalExperience.${idx}.startDate`)
    clearFieldError(`professionalExperience.${idx}.endDate`)
    clearFieldError(`professionalExperience.${idx}.title`)
    if (!String(exp.title || '').trim()) setFieldError(`professionalExperience.${idx}.title`, 'Title is required.')
    if (!DATE_YYYY_MM.test(String(exp.startDate || ''))) setFieldError(`professionalExperience.${idx}.startDate`, 'Use YYYY-MM format.')
    const endDate = String(exp.endDate || '')
    if (!(endDate === 'Present' || DATE_YYYY_MM.test(endDate))) {
      setFieldError(`professionalExperience.${idx}.endDate`, 'Use YYYY-MM or Present.')
    }
  })
}

function validateCoverLetter() {
  clearFieldError('coverLetter.recipient')
  clearFieldError('coverLetter.body')
  clearFieldError('coverLetter.closing')
  if (!String(form.coverLetter.recipient || '').trim()) setFieldError('coverLetter.recipient', 'Recipient is required.')
  const body = Array.isArray(form.coverLetter.body) ? form.coverLetter.body : []
  if (!body.length || !body.some((p) => String(p || '').trim())) setFieldError('coverLetter.body', 'Add at least one body paragraph.')
  if (!String(form.coverLetter.closing || '').trim()) setFieldError('coverLetter.closing', 'Closing is required.')
}

function validateSection(section) {
  if (section === 'meta') validateCompanyMeta()
  if (section === 'personal') validatePersonalInfo()
  if (section === 'headline') validateHeadlineSummary()
  if (section === 'skills') validateSkills()
  if (section === 'experience') validateExperience()
  if (section === 'cover') validateCoverLetter()
}

function validateAllSections() {
  validateSection('meta')
  validateSection('personal')
  validateSection('headline')
  validateSection('skills')
  validateSection('experience')
  validateSection('cover')
}

function getPdfLabels(language) {
  return PDF_I18N[language] || PDF_I18N.English
}

function localizeRecipient(recipient, labels) {
  const value = String(recipient || '').trim()
  if (!value) return labels.hiringManager
  if (value.toLowerCase() === 'hiring manager') return labels.hiringManager
  return value
}

function localizeClosing(closing, labels) {
  const value = String(closing || '').trim()
  if (!value) return ''
  if (/^sincerely\b/i.test(value)) return value.replace(/^sincerely\b/i, labels.sincerely)
  return value
}

function sanitizeFilePart(value) {
  return String(value || '').trim().replace(/\s+/g, '_').replace(/[^\w-]/g, '')
}

function askDeleteConfirmation() {
  return new Promise((resolve) => {
    confirmDialogResolver = resolve
    confirmDialogOpen.value = true
  })
}

function onConfirmDialogYes() {
  confirmDialogOpen.value = false
  if (confirmDialogResolver) confirmDialogResolver(true)
  confirmDialogResolver = null
}

function onConfirmDialogNo() {
  confirmDialogOpen.value = false
  if (confirmDialogResolver) confirmDialogResolver(false)
  confirmDialogResolver = null
}

function addSkillCategory() {
  const draftName = String(skillCategoryDraft.value || '').trim()
  const name = draftName || `Category${Object.keys(form.resume.skills || {}).length + 1}`
  if (!form.resume.skills || typeof form.resume.skills !== 'object') form.resume.skills = {}
  if (Object.prototype.hasOwnProperty.call(form.resume.skills, name)) return
  form.resume.skills[name] = []
  skillDrafts[name] = ''
  skillCategoryDraft.value = ''
}

async function removeSkillCategory(key) {
  if (!(await askDeleteConfirmation())) return
  delete form.resume.skills[key]
  delete skillDrafts[key]
}

function renameSkillCategory(oldKey, newKey) {
  const trimmed = String(newKey || '').trim()
  if (!trimmed || trimmed === oldKey) return
  if (Object.prototype.hasOwnProperty.call(form.resume.skills, trimmed)) return
  form.resume.skills[trimmed] = form.resume.skills[oldKey]
  delete form.resume.skills[oldKey]
  skillDrafts[trimmed] = skillDrafts[oldKey] ?? ''
  delete skillDrafts[oldKey]
}

function addSkillChip(key) {
  const raw = String(skillDrafts[key] || '')
  if (!raw.trim()) return
  if (!Array.isArray(form.resume.skills[key])) form.resume.skills[key] = []
  raw.split(',').map((s) => s.trim()).filter(Boolean).forEach((chip) => {
    if (!form.resume.skills[key].includes(chip)) form.resume.skills[key].push(chip)
  })
  skillDrafts[key] = ''
}

async function removeSkillChip(key, index) {
  if (!(await askDeleteConfirmation())) return
  form.resume.skills[key].splice(index, 1)
}

function addTechChip(expIndex) {
  const raw = String(techDrafts[expIndex] || '')
  if (!raw.trim()) return
  const exp = form.resume.professionalExperience[expIndex]
  if (!Array.isArray(exp.technologies)) exp.technologies = []
  raw.split(',').map((s) => s.trim()).filter(Boolean).forEach((chip) => {
    if (!exp.technologies.includes(chip)) exp.technologies.push(chip)
  })
  techDrafts[expIndex] = ''
}

function rebuildResponsibilitiesDrafts() {
  Object.keys(responsibilityDrafts).forEach((key) => delete responsibilityDrafts[key])
  const experiences = Array.isArray(form.resume.professionalExperience) ? form.resume.professionalExperience : []
  experiences.forEach((exp, idx) => {
    responsibilityDrafts[idx] = Array.isArray(exp?.responsibilities) ? exp.responsibilities.join('\n') : ''
  })
}

function syncResponsibilitiesFromDraft(expIndex) {
  const exp = form.resume.professionalExperience?.[expIndex]
  if (!exp) return
  const raw = String(responsibilityDrafts[expIndex] || '')
  exp.responsibilities = raw
    .split('\n')
    .map((v) => v.trim())
    .filter(Boolean)
}

async function removeTechChip(expIndex, chipIndex) {
  if (!(await askDeleteConfirmation())) return
  form.resume.professionalExperience[expIndex].technologies.splice(chipIndex, 1)
}

function addItem(listName, factory) {
  if (!Array.isArray(form.resume[listName])) form.resume[listName] = []
  form.resume[listName].push(factory())
  if (listName === 'professionalExperience') rebuildResponsibilitiesDrafts()
}

async function removeItem(listName, index, _label = 'item') {
  if (!(await askDeleteConfirmation())) return
  form.resume[listName].splice(index, 1)
  if (listName === 'professionalExperience') rebuildResponsibilitiesDrafts()
}

function moveExperience(index, direction) {
  const list = form.resume.professionalExperience
  const target = index + direction
  if (!Array.isArray(list) || target < 0 || target >= list.length) return
  const current = list[index]
  list[index] = list[target]
  list[target] = current
  rebuildResponsibilitiesDrafts()
}

function duplicateExperience(index) {
  const list = form.resume.professionalExperience
  if (!list[index]) return
  const clone = JSON.parse(JSON.stringify(list[index]))
  list.splice(index + 1, 0, clone)
  rebuildResponsibilitiesDrafts()
}

function addCoverParagraph() {
  if (!Array.isArray(form.coverLetter.body)) form.coverLetter.body = []
  form.coverLetter.body.push('')
}

async function removeCoverParagraph(index) {
  if (!(await askDeleteConfirmation())) return
  form.coverLetter.body.splice(index, 1)
}

function normalizeEntry(entry) {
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

function getPayload() {
  return {
    id: form.id,
    company: form.company,
    position: form.position,
    cvLanguage: form.cvLanguage,
    resume: form.resume,
    coverLetter: form.coverLetter
  }
}

function markSavedState() {
  draftSnapshot.value = JSON.stringify(getPayload())
  saveState.value = 'saved'
}

async function loadEntry() {
  if (!token) return navigateTo('/login')
  loading.value = true
  try {
    const r = await $fetch(`${cfg.public.apiBase}/entries/${entryId.value}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
    if (!r?.success || !r?.entry) {
      errorMessage.value = r?.message || 'Unable to load entry'
      return
    }
    Object.assign(form, normalizeEntry(r.entry))
    Object.keys(skillDrafts).forEach((key) => delete skillDrafts[key])
    Object.keys(form.resume.skills || {}).forEach((key) => { skillDrafts[key] = '' })
    rebuildResponsibilitiesDrafts()
    markSavedState()
  } catch (err) {
    errorMessage.value = err?.data?.message || err?.message || 'Unable to load entry'
  } finally {
    loading.value = false
  }
}

function notifySuccess(message) {
  successMessage.value = message
  setTimeout(() => {
    if (successMessage.value === message) successMessage.value = ''
  }, 2200)
}

function runContractValidation() {
  return validateGenerationResultContract({
    schemaVersion: '1.0',
    resume: form.resume,
    coverLetter: form.coverLetter
  })
}

async function save(options = {}) {
  const { section = null, silent = false } = options
  if (saving.value) return false
  errorMessage.value = ''
  if (!silent) successMessage.value = ''
  if (section) validateSection(section)
  else validateAllSections()
  if (errorSummary.value.length) {
    if (!silent) errorMessage.value = 'Please fix the highlighted fields.'
    saveState.value = 'error'
    return false
  }
  const contractValidation = runContractValidation()
  if (!contractValidation.valid) {
    errorMessage.value = `Contract validation failed: ${contractValidation.errors[0] || 'invalid data'}`
    saveState.value = 'error'
    return false
  }
  saving.value = true
  saveState.value = 'saving'
  try {
    const r = await $fetch(`${cfg.public.apiBase}/entries/update`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: getPayload()
    })
    if (!r?.success) {
      errorMessage.value = r?.message || 'Unable to save changes'
      saveState.value = 'error'
      return false
    }
    markSavedState()
    if (!silent) notifySuccess(section ? 'Section saved.' : 'Entry updated successfully.')
    return true
  } catch (err) {
    errorMessage.value = err?.data?.message || err?.message || 'Unable to save changes'
    saveState.value = 'error'
    return false
  } finally {
    saving.value = false
  }
}
async function download(kind) {
  if (downloading.value) return
  validateAllSections()
  if (errorSummary.value.length) {
    errorMessage.value = 'Fix form errors before exporting PDF.'
    return
  }
  const contractValidation = runContractValidation()
  if (!contractValidation.valid) {
    errorMessage.value = `Cannot export invalid data: ${contractValidation.errors[0] || 'invalid data'}`
    return
  }
  const payload = kind === 'resume' ? form.resume : form.coverLetter
  downloading.value = true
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

function makePdf(jsPDF, docType, data, language = 'English', fileCompany = 'cv', filePosition = 'document') {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const M = 48
  const WRAP = 515
  const H = 842
  let y = 64
  const labels = getPdfLabels(language)

  function sanitizePdfText(value) {
    return String(value ?? '')
      .replace(/\u00A0/g, ' ')
      .replace(/[→⇒➜➤]/g, '->')
      .replace(/[✓✔]/g, '-')
      .replace(/…/g, '...')
  }

  function addTextBlock(txt, font = 'Times', style = 'normal', size = 11, indent = 0) {
    if (!txt) return y
    doc.setFont(font, style).setFontSize(size)
    const lines = doc.splitTextToSize(sanitizePdfText(txt), WRAP - indent)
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

  function addSectionHeader(title) {
    doc.setFont('Helvetica', 'bold').setFontSize(14).text(title, M, y)
    y += 6
    doc.setLineWidth(0.6).line(M, y, M + WRAP, y)
    y += 18
  }

  if (docType === 'resume') {
    doc.setFont('Helvetica', 'bold').setFontSize(20)
    doc.text(sanitizePdfText(data.personalInformation?.name || ''), M, y)
    y += 24
    doc.setFont('Helvetica', 'normal').setFontSize(14)
    doc.text(sanitizePdfText(data.professionalHeadline || ''), M, y)
    y += 24
    doc.setFont('Times', 'normal').setFontSize(11)
    const githubValue = String(data.personalInformation?.github || '').trim()
    const contact = [
      `${labels.email}: ${data.personalInformation?.email || ''}`,
      `${labels.phone}: ${data.personalInformation?.phone || ''}`,
      `${labels.location}: ${data.personalInformation?.location || ''}`,
      `LinkedIn: ${data.personalInformation?.linkedin || ''}`,
      ...(githubValue ? [`GitHub: ${githubValue}`] : [])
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
      doc.setFont('Helvetica', 'bold').setFontSize(12).text(exp.title || '', M, y)
      y += 14
      doc.setFont('Times', 'italic').setFontSize(11)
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
        doc.setFont('Helvetica', 'bold').setFontSize(12).text(ed.degree || '', M, y)
        y += 14
        doc.setFont('Times', 'italic').setFontSize(11)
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
        doc.setFont('Helvetica', 'bold').setFontSize(12).text(p.name || '', M, y)
        y += 14
        doc.setFont('Times', 'italic').setFontSize(11)
        y = addTextBlock(`${p.role || ''} - ${p.date || ''}`)
        y = addTextBlock(p.description || '')
        y += 12
      })
    }
  } else {
    doc.setFont('Times', 'normal').setFontSize(11)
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

function focusField(path) {
  const escaped = path.replaceAll('.', '\\.')
  const el = document.querySelector(`[data-field="${escaped}"]`) || document.querySelector(`[data-field^="${escaped}"]`)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

watch(
  () => form,
  () => {
    if (loading.value) return
    if (hasUnsavedChanges.value) saveState.value = 'unsaved'
    validateAllSections()
    if (autosaveTimer) clearTimeout(autosaveTimer)
    if (!autosaveEnabled.value || !hasUnsavedChanges.value || errorSummary.value.length) return
    autosaveTimer = setTimeout(async () => {
      await save({ silent: true })
    }, 4500)
  },
  { deep: true }
)

onBeforeRouteLeave((to, from, next) => {
  if (!hasUnsavedChanges.value) return next()
  if (window.confirm('You have unsaved changes. Leave this page?')) return next()
  return next(false)
})

function onBeforeUnload(event) {
  if (!hasUnsavedChanges.value) return
  event.preventDefault()
  event.returnValue = ''
}

onMounted(() => {
  loadEntry()
  window.addEventListener('beforeunload', onBeforeUnload)
})

onUnmounted(() => {
  window.removeEventListener('beforeunload', onBeforeUnload)
  if (autosaveTimer) clearTimeout(autosaveTimer)
})
</script>

<template>
  <div class="max-w-7xl mx-auto pb-10">
    <div class="sticky top-0 z-20 bg-slate-50/95 backdrop-blur border border-slate-200 rounded-lg px-4 py-3 mb-4 flex flex-wrap gap-3 items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold">Edit Generated Entry</h1>
        <p class="text-sm" :class="saveState === 'saved' ? 'text-emerald-700' : saveState === 'unsaved' ? 'text-amber-700' : saveState === 'saving' ? 'text-blue-700' : 'text-red-700'">
          {{ saveStateLabel }}
        </p>
      </div>
      <div class="flex items-center gap-2">
        <label class="inline-flex items-center gap-2 text-sm text-gray-700">
          <input v-model="autosaveEnabled" type="checkbox">
          Autosave
        </label>
        <button class="btn-secondary" @click="navigateTo('/generate')">Back</button>
        <button class="btn" :disabled="saving || loading" @click="save()">
          {{ saving ? 'Saving...' : 'Save All' }}
        </button>
      </div>
    </div>

    <InlineNotice :message="errorMessage" type="error" />
    <InlineNotice :message="successMessage" type="success" />

    <div v-if="errorSummary.length" class="bg-red-50 border border-red-200 rounded p-3 mb-4">
      <p class="text-sm font-semibold text-red-800 mb-2">Please fix {{ errorSummary.length }} field(s):</p>
      <ul class="text-sm text-red-700 list-disc pl-5">
        <li v-for="item in errorSummary" :key="item.field" class="cursor-pointer hover:underline" @click="focusField(item.field)">
          {{ item.message }}
        </li>
      </ul>
    </div>

    <div v-if="loading" class="text-sm text-gray-600">Loading entry...</div>

    <div v-else class="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-4">
      <div class="space-y-4">
        <details open class="card">
          <summary class="section-title cursor-pointer">Meta</summary>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
            <div>
              <label class="label">Company</label>
              <input v-model="form.company" class="input" data-field="company">
              <p v-if="fieldErrors.company" class="error-text">{{ fieldErrors.company }}</p>
            </div>
            <div>
              <label class="label">Position</label>
              <input v-model="form.position" class="input" data-field="position">
              <p v-if="fieldErrors.position" class="error-text">{{ fieldErrors.position }}</p>
            </div>
            <div>
              <label class="label">Language</label>
              <select v-model="form.cvLanguage" class="input">
                <option v-for="lang in ALLOWED_LANGUAGES" :key="lang">{{ lang }}</option>
              </select>
            </div>
          </div>
          <div class="mt-3">
            <button class="btn-secondary" :disabled="saving" @click="save({ section: 'meta' })">Save Section</button>
          </div>
        </details>

        <details open class="card">
          <summary class="section-title cursor-pointer">Personal Information</summary>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
            <div><label class="label">Name</label><input v-model="form.resume.personalInformation.name" class="input" data-field="personalInformation.name"><p v-if="fieldErrors['personalInformation.name']" class="error-text">{{ fieldErrors['personalInformation.name'] }}</p></div>
            <div><label class="label">Email</label><input v-model="form.resume.personalInformation.email" class="input" data-field="personalInformation.email"><p v-if="fieldErrors['personalInformation.email']" class="error-text">{{ fieldErrors['personalInformation.email'] }}</p></div>
            <div><label class="label">Phone</label><input v-model="form.resume.personalInformation.phone" class="input" data-field="personalInformation.phone"><p v-if="fieldErrors['personalInformation.phone']" class="error-text">{{ fieldErrors['personalInformation.phone'] }}</p></div>
            <div><label class="label">Location</label><input v-model="form.resume.personalInformation.location" class="input" data-field="personalInformation.location"><p v-if="fieldErrors['personalInformation.location']" class="error-text">{{ fieldErrors['personalInformation.location'] }}</p></div>
            <div><label class="label">LinkedIn</label><input v-model="form.resume.personalInformation.linkedin" class="input"></div>
            <div><label class="label">GitHub</label><input v-model="form.resume.personalInformation.github" class="input"></div>
          </div>
          <div class="mt-3">
            <button class="btn-secondary" :disabled="saving" @click="save({ section: 'personal' })">Save Section</button>
          </div>
        </details>
        <details open class="card">
          <summary class="section-title cursor-pointer">Headline and Summary</summary>
          <div class="mt-3">
            <label class="label">Professional Headline</label>
            <input v-model="form.resume.professionalHeadline" class="input" data-field="professionalHeadline">
            <p class="hint">Keep it concise and role-focused.</p>
            <p v-if="fieldErrors.professionalHeadline" class="error-text">{{ fieldErrors.professionalHeadline }}</p>
            <label class="label mt-2">Summary</label>
            <textarea v-model="form.resume.summary" class="textarea h-28" data-field="summary" />
            <p class="hint">3-4 lines with value and impact.</p>
            <p v-if="fieldErrors.summary" class="error-text">{{ fieldErrors.summary }}</p>
          </div>
          <div class="mt-3">
            <button class="btn-secondary" :disabled="saving" @click="save({ section: 'headline' })">Save Section</button>
          </div>
        </details>

        <details open class="card">
          <summary class="section-title cursor-pointer">Skills</summary>
          <div class="mt-3 space-y-3" data-field="skills">
            <p v-if="fieldErrors.skills" class="error-text">{{ fieldErrors.skills }}</p>
            <div class="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-2">
              <input v-model="skillCategoryDraft.value" class="input mb-0" placeholder="New category name">
              <button class="btn-secondary" @click="addSkillCategory">Add Category</button>
            </div>
            <div v-for="(values, key) in form.resume.skills" :key="key" class="border border-gray-200 rounded p-3">
              <div class="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-2">
                <input class="input mb-0" :value="key" @change="renameSkillCategory(key, $event.target.value)">
                <button class="btn-danger" @click="removeSkillCategory(key)">Delete Category</button>
              </div>
              <div class="chips-wrap mt-2">
                <span v-for="(chip, idx) in values" :key="`${key}-${chip}-${idx}`" class="chip">
                  {{ chip }}
                  <button class="chip-x" @click="removeSkillChip(key, idx)">x</button>
                </span>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-2 mt-2">
                <input
                  :value="skillDrafts[key] || ''"
                  class="input mb-0"
                  placeholder="Type a skill and press Enter"
                  @input="skillDrafts[key] = $event.target.value"
                  @keydown.enter.prevent="addSkillChip(key)"
                >
                <button class="btn-secondary" @click="addSkillChip(key)">Add Skill</button>
              </div>
            </div>
          </div>
          <div class="mt-3">
            <button class="btn-secondary" :disabled="saving" @click="save({ section: 'skills' })">Save Section</button>
          </div>
        </details>

        <details open class="card">
          <summary class="section-title cursor-pointer">Professional Experience</summary>
          <div class="mt-3 space-y-3" data-field="professionalExperience">
            <p v-if="fieldErrors.professionalExperience" class="error-text">{{ fieldErrors.professionalExperience }}</p>
            <div v-for="(exp, idx) in form.resume.professionalExperience" :key="idx" class="border border-gray-200 rounded p-3">
              <div class="flex flex-wrap gap-2 mb-2">
                <button class="btn-secondary" @click="moveExperience(idx, -1)">Up</button>
                <button class="btn-secondary" @click="moveExperience(idx, 1)">Down</button>
                <button class="btn-secondary" @click="duplicateExperience(idx)">Duplicate</button>
                <button class="btn-danger" @click="removeItem('professionalExperience', idx, 'experience')">Delete</button>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div><label class="label">Title</label><input v-model="exp.title" class="input" :data-field="`professionalExperience.${idx}.title`"><p v-if="fieldErrors[`professionalExperience.${idx}.title`]" class="error-text">{{ fieldErrors[`professionalExperience.${idx}.title`] }}</p></div>
                <div><label class="label">Company</label><input v-model="exp.company" class="input" /></div>
                <div><label class="label">Location</label><input v-model="exp.location" class="input" /></div>
                <div><label class="label">Modality</label><input v-model="exp.modality" class="input" /></div>
                <div>
                  <label class="label">Start Date</label>
                  <input v-model="exp.startDate" class="input" placeholder="YYYY-MM" :data-field="`professionalExperience.${idx}.startDate`">
                  <p class="hint">Required format: YYYY-MM</p>
                  <p v-if="fieldErrors[`professionalExperience.${idx}.startDate`]" class="error-text">{{ fieldErrors[`professionalExperience.${idx}.startDate`] }}</p>
                </div>
                <div>
                  <label class="label">End Date</label>
                  <input v-model="exp.endDate" class="input" placeholder="YYYY-MM or Present" :data-field="`professionalExperience.${idx}.endDate`">
                  <p class="hint">Use YYYY-MM or Present</p>
                  <p v-if="fieldErrors[`professionalExperience.${idx}.endDate`]" class="error-text">{{ fieldErrors[`professionalExperience.${idx}.endDate`] }}</p>
                </div>
              </div>
              <label class="label">Responsibilities (one per line)</label>
              <textarea
                class="textarea h-24"
                v-model="responsibilityDrafts[idx]"
                @input="syncResponsibilitiesFromDraft(idx)"
              />
              <label class="label">Technologies</label>
              <div class="chips-wrap">
                <span v-for="(chip, chipIdx) in exp.technologies" :key="`tech-${idx}-${chip}-${chipIdx}`" class="chip">
                  {{ chip }}
                  <button class="chip-x" @click="removeTechChip(idx, chipIdx)">x</button>
                </span>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-2 mt-2">
                <input
                  :value="techDrafts[idx] || ''"
                  class="input mb-0"
                  placeholder="Type a technology and press Enter"
                  @input="techDrafts[idx] = $event.target.value"
                  @keydown.enter.prevent="addTechChip(idx)"
                >
                <button class="btn-secondary" @click="addTechChip(idx)">Add Technology</button>
              </div>
            </div>
            <button
              class="btn-secondary"
              @click="addItem('professionalExperience', () => ({ title:'', company:'', location:'', modality:'', startDate:'', endDate:'', responsibilities:[], technologies:[] }))"
            >
              Add Experience
            </button>
          </div>
          <div class="mt-3">
            <button class="btn-secondary" :disabled="saving" @click="save({ section: 'experience' })">Save Section</button>
          </div>
        </details>

        <details open class="card">
          <summary class="section-title cursor-pointer">Cover Letter</summary>
          <div class="mt-3 space-y-2" data-field="coverLetter.body">
            <div><label class="label">Date</label><input v-model="form.coverLetter.date" class="input" /></div>
            <div>
              <label class="label">Recipient</label>
              <input v-model="form.coverLetter.recipient" class="input" data-field="coverLetter.recipient" />
              <p v-if="fieldErrors['coverLetter.recipient']" class="error-text">{{ fieldErrors['coverLetter.recipient'] }}</p>
            </div>
            <div>
              <label class="label">Body Paragraphs</label>
              <p class="hint">Add one paragraph per block for better readability.</p>
              <div v-for="(paragraph, idx) in form.coverLetter.body" :key="`cl-${idx}`" class="flex gap-2 mb-2">
                <textarea v-model="form.coverLetter.body[idx]" class="textarea h-20 mb-0" />
                <button class="btn-danger" @click="removeCoverParagraph(idx)">Delete</button>
              </div>
              <p v-if="fieldErrors['coverLetter.body']" class="error-text">{{ fieldErrors['coverLetter.body'] }}</p>
              <button class="btn-secondary" @click="addCoverParagraph">Add Paragraph</button>
            </div>
            <div>
              <label class="label">Closing</label>
              <input v-model="form.coverLetter.closing" class="input" data-field="coverLetter.closing" />
              <p v-if="fieldErrors['coverLetter.closing']" class="error-text">{{ fieldErrors['coverLetter.closing'] }}</p>
            </div>
          </div>
          <div class="mt-3">
            <button class="btn-secondary" :disabled="saving" @click="save({ section: 'cover' })">Save Section</button>
          </div>
        </details>
      </div>

      <aside class="space-y-4">
        <div class="card sticky top-24">
          <h2 class="section-title">Live Preview</h2>
          <div class="mt-3">
            <h3 class="font-semibold">Resume</h3>
            <p class="text-sm text-gray-700">{{ resumePreview.name || 'Name preview' }}</p>
            <p class="text-xs text-gray-500">{{ resumePreview.contact || 'Contact preview' }}</p>
            <p class="text-sm mt-2">{{ resumePreview.headline || 'Headline preview' }}</p>
            <p class="text-sm text-gray-700 mt-2 whitespace-pre-wrap">{{ resumePreview.summary || 'Summary preview' }}</p>
            <div class="mt-2">
              <p class="text-xs font-semibold text-gray-600">Top Experience</p>
              <p v-for="item in resumePreview.topExp" :key="item" class="text-sm">- {{ item }}</p>
            </div>
          </div>

          <div class="mt-4 border-t border-gray-200 pt-3">
            <h3 class="font-semibold">Cover Letter</h3>
            <p class="text-xs text-gray-500">{{ coverPreview.date }}</p>
            <p class="text-sm">{{ coverPreview.recipient }}</p>
            <p class="text-sm mt-2 whitespace-pre-wrap">{{ coverPreview.body.join('\n\n') }}</p>
            <p class="text-sm mt-2">{{ coverPreview.closing }}</p>
          </div>

          <div class="space-y-2 mt-4">
            <button class="btn w-full" :disabled="downloading" @click="download('resume')">Download Resume PDF</button>
            <button class="btn w-full" :disabled="downloading" @click="download('coverLetter')">Download Cover Letter PDF</button>
          </div>
        </div>
      </aside>
    </div>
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
.card { @apply bg-white border border-gray-200 rounded-lg p-4; }
.section-title { @apply text-lg font-semibold; }
.label { @apply block text-sm font-medium text-gray-700 mb-1; }
.hint { @apply text-xs text-gray-500; }
.error-text { @apply text-xs text-red-600 mt-1; }
.input { @apply w-full mb-2 p-2 border border-gray-300 rounded; }
.textarea { @apply w-full mb-2 p-2 border border-gray-300 rounded; }
.btn { @apply bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded transition disabled:opacity-70 disabled:cursor-not-allowed; }
.btn-secondary { @apply bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-2 rounded transition text-sm; }
.btn-danger { @apply bg-red-100 hover:bg-red-200 text-red-700 px-3 py-2 rounded transition text-sm; }
.chips-wrap { @apply flex flex-wrap gap-2; }
.chip { @apply inline-flex items-center gap-1 px-2 py-1 text-xs rounded-full bg-slate-100 text-slate-700 border border-slate-200; }
.chip-x { @apply text-slate-500 hover:text-slate-800 leading-none; }
</style>

