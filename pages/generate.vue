<script setup lang="ts">
import { jsPDF } from 'jspdf';

/* ─── Runtime config & auth ─────────────────────────────── */
const config = useRuntimeConfig();
const token  = localStorage.getItem('token');
if (!token) navigateTo('/login');

/* ─── Reactive state ─────────────────────────────────────── */
const company        = ref('');
const position       = ref('');
const jobDescription = ref('');
const result   = reactive({ resume:'', coverLetter:'' });
const entries  = ref<any[]>([]);

/* ─── Cargar historial ──────────────────────────────────── */
onMounted(loadEntries);
async function loadEntries () {
  const res:any = await $fetch(`${config.public.apiBase}/entries/list`, {
    headers:{ Authorization:`Bearer ${token}` }
  });
  if (res.success) entries.value = res.entries;
}

/* ─── Generar doc & guardar ─────────────────────────────── */
async function generate () {
  const gen:any = await $fetch(`${config.public.apiBase}/users/generate`, {
    method :'POST',
    body   :{ jobDescription: jobDescription.value },
    headers:{ Authorization:`Bearer ${token}` }
  });
  if (!gen.success) return alert(gen.message);

  result.resume      = gen.resume;
  result.coverLetter = gen.coverLetter;

  /* Guardar historial */
  await $fetch(`${config.public.apiBase}/entries/add`, {
    method :'POST',
    body   :{
      company     : company.value,
      position    : position.value,
      jobDescription: jobDescription.value,
      resume      : gen.resume,
      coverLetter : gen.coverLetter
    },
    headers:{ Authorization:`Bearer ${token}` }
  });
  loadEntries();
}

/* ─── Eliminar entrada ─────────────────────────────────── */
async function remove(id:string){
  await $fetch(`${config.public.apiBase}/entries/delete`,{
    method :'POST',
    body   :{ id },
    headers:{ Authorization:`Bearer ${token}` }
  });
  loadEntries();
}

/* ─── Descargar PDFs con jsPDF ──────────────────────────── */
function download(type:'resume'|'cover') {
  const doc   = new jsPDF({ unit:'pt', format:'a4' });
  const text  = type === 'resume' ? result.resume : result.coverLetter;
  const title = type === 'resume' ? 'RESUME' : 'COVER LETTER';

  const lines = doc.splitTextToSize(text, 540); // 72pt margin
  doc.setFontSize(12);
  doc.text(lines, 36, 54);
  doc.save(`${company.value}_${position.value}_${title}.pdf`);
}
</script>

<template>
  <div class="max-w-3xl mx-auto">
    <h2 class="text-2xl font-bold mb-4">Generate ATS-friendly Resume & Cover Letter</h2>

    <!-- Formulario -->
    <input v-model="company"        placeholder="Company"        class="input" />
    <input v-model="position"       placeholder="Position"       class="input" />
    <textarea v-model="jobDescription"
              placeholder="Job description"
              class="textarea h-40" />

    <button @click="generate" class="btn">Generate</button>

    <div v-if="result.resume" class="mt-4 space-x-2">
      <button @click="download('resume')" class="btn">📄 Download Resume</button>
      <button @click="download('cover')"  class="btn">📝 Download Cover Letter</button>
    </div>

    <!-- Vista rápida -->
    <div v-if="result.resume" class="bg-white mt-6 p-4 rounded shadow">
      <h3 class="text-lg font-bold">Preview: Resume</h3>
      <pre class="whitespace-pre-wrap">{{ result.resume }}</pre>
      <h3 class="text-lg font-bold mt-4">Preview: Cover Letter</h3>
      <pre class="whitespace-pre-wrap">{{ result.coverLetter }}</pre>
    </div>

    <!-- Historial -->
    <div class="mt-10">
      <h3 class="text-xl font-semibold">History</h3>
      <div v-for="e in entries" :key="e._id" class="border p-4 rounded my-2">
        <div class="flex justify-between items-center">
          <div>
            <strong>{{ e.company }}</strong> – {{ e.position }}<br>
            <small>{{ new Date(e.createdAt).toLocaleString() }}</small>
          </div>
          <button @click="remove(e._id)" class="text-red-600">Delete</button>
        </div>
        <details class="mt-2">
          <summary class="cursor-pointer text-blue-600">Show documents</summary>
          <h4 class="font-semibold mt-2">Resume</h4>
          <pre class="bg-gray-50 p-2 whitespace-pre-wrap">{{ e.resume }}</pre>
          <h4 class="font-semibold mt-2">Cover Letter</h4>
          <pre class="bg-gray-50 p-2 whitespace-pre-wrap">{{ e.coverLetter }}</pre>
        </details>
      </div>
    </div>
  </div>
</template>

<style scoped>
.input{display:block;width:100%;margin-bottom:.5rem;padding:.5rem;border:1px solid #ccc;border-radius:4px}
.textarea{width:100%;margin-bottom:.5rem;padding:.5rem;border:1px solid #ccc;border-radius:4px}
.btn{background:#007bff;color:#fff;padding:.5rem 1rem;border:none;border-radius:4px;margin-top:.5rem;transition:background .2s}
.btn:hover{background:#0069d9}
</style>
