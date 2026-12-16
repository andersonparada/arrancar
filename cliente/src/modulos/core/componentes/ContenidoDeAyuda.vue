<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { entradaDeGlosario } from '../ayuda/glosario';
import { FRASE_DE_QUIEN, type RequisitoResuelto } from '../ayuda/ayuda-de-pantalla';
import type { AyudaDePantalla } from '../tipos';

/** Lo que dice la ayuda de una pantalla: solo presenta; los requisitos llegan ya resueltos según lo que el usuario puede. */
const props = defineProps<{ ayuda: AyudaDePantalla; requisitos: RequisitoResuelto[]; contacto: string }>();

const terminos = computed(() => (props.ayuda.terminos ?? []).map(entradaDeGlosario));
const titulo = 'text-sm font-semibold uppercase tracking-wide text-tierra-600 dark:text-tierra-300';
</script>

<template>
  <div class="flex flex-col gap-5 text-sm text-tierra-800 dark:text-tierra-100">
    <section aria-labelledby="ayuda-para">
      <h3 id="ayuda-para" :class="titulo">Para qué sirve</h3>
      <p class="mt-1.5 text-base">{{ ayuda.para }}</p>
    </section>

    <section v-if="requisitos.length" aria-labelledby="ayuda-antes">
      <h3 id="ayuda-antes" :class="titulo">Antes de empezar</h3>
      <ul class="mt-1.5 list-disc space-y-1.5 pl-5">
        <li v-for="requisito in requisitos" :key="requisito.texto">
          {{ requisito.texto }}
          <RouterLink
            v-if="requisito.ruta"
            :to="requisito.ruta"
            class="font-medium text-campo-800 underline dark:text-campo-300"
          >
            Ir allí
          </RouterLink>
          <span v-else-if="requisito.pedirA" class="text-tierra-600 dark:text-tierra-300">
            {{ FRASE_DE_QUIEN[requisito.pedirA] }}
            <template v-if="requisito.pedirA === 'soporte'">Soporte: {{ contacto }}</template>
          </span>
        </li>
      </ul>
    </section>

    <section v-if="ayuda.pasos?.length" aria-labelledby="ayuda-pasos">
      <h3 id="ayuda-pasos" :class="titulo">Cómo se hace</h3>
      <ol class="mt-1.5 list-decimal space-y-1.5 pl-5">
        <li v-for="paso in ayuda.pasos" :key="paso">{{ paso }}</li>
      </ol>
    </section>

    <section v-if="ayuda.preguntas?.length" aria-labelledby="ayuda-preguntas">
      <h3 id="ayuda-preguntas" :class="titulo">Preguntas frecuentes</h3>
      <div class="mt-1.5 divide-y divide-tierra-200 dark:divide-tierra-700">
        <details v-for="item in ayuda.preguntas" :key="item.pregunta" class="py-2">
          <summary class="cursor-pointer font-medium">{{ item.pregunta }}</summary>
          <p class="mt-1.5 text-tierra-700 dark:text-tierra-300">{{ item.respuesta }}</p>
        </details>
      </div>
    </section>

    <section v-if="terminos.length" aria-labelledby="ayuda-terminos">
      <h3 id="ayuda-terminos" :class="titulo">Palabras que conviene saber</h3>
      <dl class="mt-1.5 space-y-2">
        <div v-for="entrada in terminos" :key="entrada.termino">
          <dt class="font-medium">{{ entrada.termino }}</dt>
          <dd class="text-tierra-700 dark:text-tierra-300">{{ entrada.definicion }}</dd>
        </div>
      </dl>
    </section>
  </div>
</template>
