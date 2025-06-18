<script setup lang="ts">
import html2pdf from 'html2pdf.js';

const config          = useRuntimeConfig();
const token           = localStorage.getItem('token');
const profile         = JSON.parse(localStorage.getItem('user') || '{}');

const company         = ref('');
const position        = ref('');
const jobDescription  = ref('');
const result  = reactive({ resume:'', coverLetter:'' });
const entries = ref<any[]>([]);

/* ─ Redirección si no hay token ─ */
if (!token) navigateTo('/login');

/* ─ Cargar historial al montar ─ */
onMounted(loadEntries);
async function loadEntries () {
  const res: any = await $fetch(`${config.public.apiBase}/entries/list`, {
    headers: { Authorization:`Bearer ${token}` }
  });
  if (res.success) entries.value = res.entries;
}

/* ─ Generar documentos y guardarlos ─ */
async function generate () {
  const gen: any = await $fetch(`${config.public.apiBase}/users/generate`, {
    method :'POST',
    body   :{ jobDescription: jobDescription.value },
    headers:{ Authorization:`Bearer ${token}` }
  });
  if (!gen.success) return alert(gen.message);

  result.resume       = gen.resume;
  result.coverLetter  = gen.coverLetter;

  /* guardar en historial */
  await $fetch(`${config.public.apiBase}/entries/add`, {
    method :'POST',
    body   :{
      company     : company.value,
      position    : position.value,
      jobDesc     : jobDescription.value,
      resume      : gen.resume,
      coverLetter : gen.coverLetter
    },
    headers:{ Authorization:`Bearer ${token}` }
  });
  loadEntries();
}

/* ─ Eliminar entrada ─ */
async function remove(id: string) {
  await $fetch(`${config.public.apiBase}/entries/delete`, {
    method :'POST',
    body   :{ id },
    headers:{ Authorization:`Bearer ${token}` }
  });
  loadEntries();
}

/* ─ Descargar PDF (ATS) ─ */
function downloadPDF () {
  const el = document.getElementById('pdf-content');
  html2pdf().from(el).set({
    margin    : 0.4,
    filename  : `${company.value}_${position.value}_ATS.pdf`,
    html2canvas:{ scale:2 },
    jsPDF     :{ unit:'in', format:'letter', orientation:'portrait' }
  }).save();
}
</script>

<template>
  <div class="max-w-3xl mx-auto">
    <h2 class="text-2xl font-bold mb-4">Generar CV + Cover Letter (ATS)</h2>

    <!-- Formulario -->
    <input v-model="company"        placeholder="Compañía"              class="input" />
    <input v-model="position"       placeholder="Puesto"                class="input" />
    <textarea v-model="jobDescription"
              placeholder="Descripción del puesto"
              class="textarea h-40" />

    <button @click="generate" class="btn">Generar</button>
    <button v-if="result.resume" @click="downloadPDF" class="btn ml-2">PDF</button>

    <!-- Resultado -->
    <div v-if="result.resume" id="pdf-content" class="bg-white mt-6 p-4 rounded shadow">
      <h3 class="text-lg font-bold">Resume (ATS-friendly)</h3>
      <pre class="whitespace-pre-wrap">{{ result.resume }}</pre>
      <h3 class="text-lg font-bold mt-4">Cover Letter</h3>
      <pre class="whitespace-pre-wrap">{{ result.coverLetter }}</pre>
    </div>

    <!-- Historial -->
    <div class="mt-10">
      <h3 class="text-xl font-semibold">Historial</h3>
      <div v-for="e in entries" :key="e._id" class="border p-4 rounded my-2">
        <div class="flex justify-between items-center">
          <div>
            <strong>{{ e.company }}</strong> – {{ e.position }}<br>
            <small>{{ new Date(e.createdAt).toLocaleString() }}</small>
          </div>
          <button @click="remove(e._id)" class="text-red-600">Eliminar</button>
        </div>
        <details class="mt-2">
          <summary class="cursor-pointer text-blue-600">Ver documentos</summary>
          <h4 class="font-semibold mt-2">CV</h4>
          <pre class="bg-gray-50 p-2 whitespace-pre-wrap">{{ e.resume }}</pre>
          <h4 class="font-semibold mt-2">Carta</h4>
          <pre class="bg-gray-50 p-2 whitespace-pre-wrap">{{ e.coverLetter }}</pre>
        </details>
      </div>
    </div>
  </div>
</template>
