<!-- /pages/generate.vue  – plain-JS Nuxt 3 component -->
<script setup>
import { validateGenerationResultContract } from '~/utils/generationResultValidator'

/* ╔═ 1. CONFIG + LOGIN REDIRECT ═════════════════════════════ */
const cfg   = useRuntimeConfig()
const token = process.client ? localStorage.getItem('token') : null
onMounted(() => { if (!token) navigateTo('/login') })   // evita SSR loop

/* ╔═ 2. REACTIVE STATE  ═════════════════════════════════════ */
const company  = ref('')
const position = ref('')
const jd       = ref('')
const outputLanguage = ref('English')
//const result   = reactive({ resume:'', coverLetter:'' })
const result   = reactive({ resume:{}, coverLetter:{} })
const entries  = ref([])
const errorMessage = ref('')
const successMessage = ref('')
const debugSchemaVersion = ref('')
const isGenerating = ref(false)
const profileCompletion = ref(null)
const minimumRequiredCompletion = ref(50)
const minimumJobDescriptionLength = ref(400)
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

/* ╔═ 3. HISTORY CRUD ════════════════════════════════════════ */
onMounted(loadHistory)
onMounted(() => {
  outputLanguage.value = readSessionCvLanguage()
})
onMounted(loadProfileCompletion)

async function loadProfileCompletion () {
  try {
    const r = await $fetch(`${cfg.public.apiBase}/users/me`, {
      headers:{ Authorization:`Bearer ${token}` }
    })
    if (r?.success && r?.profileCompletion) {
      profileCompletion.value = r.profileCompletion
    }
  } catch {
    // silent fallback: generation endpoint still performs final validation
  }
}
async function loadHistory () {
  const r = await $fetch(`${cfg.public.apiBase}/entries/list`, {
    headers:{ Authorization:`Bearer ${token}` }
  })
  if (r.success) entries.value = r.entries
}
async function remove(id){
  await $fetch(`${cfg.public.apiBase}/entries/delete`,{
    method:'POST', body:{ id },
    headers:{ Authorization:`Bearer ${token}` }
  })
  loadHistory()
}

function openEditor(id){
  navigateTo(`/editor/${id}`)
}

/* ╔═ 4. GENERATE & SAVE ═════════════════════════════════════ */
async function generate () {
  if (isGenerating.value) return
  const jdLength = String(jd.value || '').trim().length
  if (jdLength < minimumJobDescriptionLength.value) {
    errorMessage.value = `Job description must be at least ${minimumJobDescriptionLength.value} characters. Current length: ${jdLength}.`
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
    const g = await $fetch(`${cfg.public.apiBase}/users/generate`,{
      method:'POST', body:{ jobDescription: jd.value, outputLanguage: outputLanguage.value },
      headers:{ Authorization:`Bearer ${token}` }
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

    await $fetch(`${cfg.public.apiBase}/entries/add`,{
      method:'POST',
      body:{
        company:company.value, position:position.value,
        jobDescription: jd.value,
        resume:g.resume, coverLetter:g.coverLetter,
        cvLanguage: outputLanguage.value
      },
      headers:{ Authorization:`Bearer ${token}` }
    })
    successMessage.value = 'Documents generated successfully.'
    loadHistory()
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

/* ╔═ 5. PDF GENERATION  – pure json, ATS-safe  ══════════════ */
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
  /* ➊  quick markdown ⇒ plain-text with metadata */
  let txt = md
    .replace(/\*\*(.+?)\*\*/g,'$1')          // **bold** → plain
    .replace(/^\s*[-*] /gm,'• ')             // bullets
    .replace(/\[(.*?)\]\((.*?)\)/g,'$1 ($2)')// links
    .replace(/^---$/gm,'')                   // hr
    .trim()

  const doc = new jsPDF({ unit:'pt', format:'a4' })

  const M=48, WRAP=515, H=842
  let y=64

  /* ➋  header block … first 2 non-empty lines = name & tagline */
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

  /* ═════════ contacto: salto por campo ═════════════ */
  const contact = []
  while (lines.length && lines[0].trim()) {
    contact.push(lines.shift().trim())
  }
  lines.shift() // blank line

  /* ═════════ sin acabar contacto buscarmos Professional Headline ═════════════ */


  const tagProfessionalHeadline    = (lines.shift() || '').trim()
  let ProfessionalHeadline = (lines.shift() || '').trim()
  doc.setFont('Helvetica').setFontSize(14).text(ProfessionalHeadline, M, 60)
  y += 14

  /* ══════════════════════════════════════════════ */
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
    const sep = line ? '   •   ' : ''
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

  // Última línea pendiente
  if (line) {
    doc.text(line, M, y)
    y += 14
  }

  doc.setLineWidth(1).line(M, y+4, M+WRAP, y+4)
  y += 24

  /* ══════════════════════════════════════════════ */

  /* ➌  iterate rest: treat known headings & bullets            */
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

    // ⬛ Encabezado de sección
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

    const indent = l.startsWith('• ') ? 12 : 0
    const wrapped = doc.splitTextToSize(l, WRAP - indent)

    wrapped.forEach((w, i) => {
      if (y > H - M) { doc.addPage(); y = 48 }

      // Negrita solo si estamos en secciones permitidas y es primera línea del bloque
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

  function addTextBlock(txt, font='Times', style='normal', size=11, indent=0){
    if (!txt) return y
    doc.setFont(font, style).setFontSize(size)
    const lines = doc.splitTextToSize(String(txt), WRAP - indent)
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
    doc.text(data.personalInformation?.name || "", M, y)
    y+=24

    // Professional Headline
    doc.setFont('Helvetica','normal').setFontSize(14)
    doc.text(data.professionalHeadline || "", M, y)
    y+=24

    // Contact in one line
    doc.setFont('Times','normal').setFontSize(11)
    const githubValue = String(data.personalInformation?.github || "").trim()
    const contact = [
      `Email: ${data.personalInformation?.email || ""}`,
      `Phone: ${data.personalInformation?.phone || ""}`,
      `Location: ${data.personalInformation?.location || ""}`,
      `LinkedIn: ${data.personalInformation?.linkedin || ""}`,
      ...(githubValue ? [`GitHub: ${githubValue}`] : [])
    ].filter(Boolean).join("   •   ")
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
        y = addTextBlock(`${exp.company}, ${exp.location} (${exp.modality})  ${exp.startDate} – ${exp.endDate}`)
        exp.responsibilities.forEach(r=>{
          y = addTextBlock("• "+r,'Times','normal',11,12)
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
        y = addTextBlock(`${a.title} – ${a.issuer} (${a.date})`)
      })
      y+=12
    }

    // Languages
    if(data.languages?.length){
      addSectionHeader(labels.languages)
      y = addTextBlock(data.languages.map(l=>`${l.name}: ${l.level}`).join(" • "))
      y+=12
    }

    // Projects
    if(data.projects?.length){
      addSectionHeader(labels.projects)
      data.projects.forEach(p=>{
        doc.setFont('Helvetica','bold').setFontSize(12).text(p.name,M,y); y+=14
        doc.setFont('Times','italic').setFontSize(11)
        y = addTextBlock(`${p.role} – ${p.date}`)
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
<div class="max-w-3xl mx-auto">
  <h1 class="text-2xl font-bold mb-6">Generate ATS-friendly Resume &amp; Cover Letter</h1>
  <InlineNotice :message="errorMessage" type="error" />
  <InlineNotice :message="successMessage" type="success" />
  <p v-if="debugSchemaVersion" class="text-xs text-gray-500 mb-2">
    Debug schemaVersion: {{ debugSchemaVersion }}
  </p>
  <p v-if="profileCompletion" class="text-xs mb-2" :class="profileCompletion.percent >= minimumRequiredCompletion ? 'text-emerald-700' : 'text-amber-700'">
    Profile completion: {{ profileCompletion.percent }}% (minimum: {{ minimumRequiredCompletion }}%)
  </p>

  <input v-model="company"  placeholder="Company"  class="input">
  <input v-model="position" placeholder="Position" class="input">
  <label class="block text-sm font-medium text-gray-700 mb-1">Language</label>
  <select v-model="outputLanguage" class="input">
    <option>English</option>
    <option>Spanish</option>
    <option>French</option>
  </select>
  <textarea v-model="jd"     placeholder="Paste the job description" class="textarea h-40"/>
  <p class="text-xs mb-3" :class="String(jd || '').trim().length >= minimumJobDescriptionLength ? 'text-emerald-700' : 'text-amber-700'">
    Job description length: {{ String(jd || '').trim().length }} / {{ minimumJobDescriptionLength }} (minimum)
  </p>

  <button class="btn inline-flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed" :disabled="isGenerating" @click="generate">
    <svg v-if="isGenerating" class="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
      <path class="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
    <span>{{ isGenerating ? 'Generating...' : 'Generate' }}</span>
  </button>

  <!-- live result downloads -->
  <div v-if="result.resume" class="mt-4 space-x-2">
    <button class="btn" @click="download('resume',      result.resume)">📄 Resume PDF</button>
    <button class="btn" @click="download('coverLetter', result.coverLetter)">📝 Cover PDF</button>
  </div>

  <!-- previews -->
  <div v-if="result.resume" class="bg-white p-4 mt-6 rounded shadow">
    <h3 class="font-semibold">Preview – Resume</h3>
    <pre class="whitespace-pre-wrap font-mono text-sm">{{ result.resume }}</pre>
    <h3 class="mt-4 font-semibold">Preview – Cover Letter</h3>
    <pre class="whitespace-pre-wrap font-mono text-sm">{{ result.coverLetter }}</pre>
  </div>

  <!-- history list -->
  <div class="mt-10">
    <h3 class="text-xl font-semibold mb-2">History ({{ entries.length }})</h3>
    <div v-for="e in entries" :key="e._id" class="border rounded mb-4 p-4">
      <div class="flex justify-between">
        <div>
          <strong>{{ e.company }}</strong> — {{ e.position }}<br>
          <small>{{ new Date(e.createdAt).toLocaleString() }}</small>
        </div>
        <div class="space-x-2">
          <button class="text-blue-600 text-sm" @click="download('resume',      e.resume, e.cvLanguage, e.company, e.position)">CV PDF</button>
          <button class="text-blue-600 text-sm" @click="download('coverLetter', e.coverLetter, e.cvLanguage, e.company, e.position)">CL PDF</button>
          <button class="text-emerald-700 text-sm" @click="openEditor(e._id)">Edit</button>
          <button class="text-red-600  text-sm" @click="remove(e._id)">Delete</button>
        </div>
      </div>
      <details class="mt-2">
        <summary class="cursor-pointer text-blue-700">Show documents</summary>
        <h4 class="font-semibold mt-2">Resume</h4>
        <pre class="bg-gray-50 p-2 whitespace-pre-wrap text-sm">{{ e.resume }}</pre>
        <h4 class="font-semibold mt-2">Cover Letter</h4>
        <pre class="bg-gray-50 p-2 whitespace-pre-wrap text-sm">{{ e.coverLetter }}</pre>
      </details>
    </div>
  </div>
</div>
</template>

<style scoped>
.input   { @apply w-full mb-2 p-2 border border-gray-300 rounded }
.textarea{ @apply w-full mb-2 p-2 border border-gray-300 rounded }
.btn     { @apply bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded transition }
</style>



