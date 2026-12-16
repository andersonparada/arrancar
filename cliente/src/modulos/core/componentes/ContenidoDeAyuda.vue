<script setup lang="ts">
import { computed, useId } from 'vue';
import { RouterLink } from 'vue-router';
import { entradaDeGlosario } from '../ayuda/glosario';
import { textoDelEnlace, type RequisitoResuelto } from '../ayuda/ayuda-de-pantalla';
import type { AyudaDePantalla } from '../tipos';
import FraseDeQuien from './FraseDeQuien.vue';

/**
 * Lo que dice la ayuda de una pantalla: los requisitos llegan ya resueltos según lo que el usuario puede. Avisa con
 * `navegar` al seguir un enlace, para que la ventana se cierre.
 */
const props = defineProps<{ ayuda: AyudaDePantalla; requisitos: RequisitoResuelto[] }>();
const emit = defineEmits<{ navegar: [] }>();
const id = useId();

const terminos = computed(() => (props.ayuda.terminos ?? []).map(entradaDeGlosario));
const titulo = 'text-sm font-semibold uppercase tracking-wide text-tierra-600 dark:text-tierra-300';
</script>

<template>
  <div class="flex flex-col gap-5 text-sm text-tierra-800 dark:text-tierra-100">
    <section :aria-labelledby="`${id}-para`">
      <h3 :id="`${id}-para`" :class="titulo">Para qué sirve</h3>
      <p class="mt-1.5 text-base">{{ ayuda.para }}</p>
    </section>

    <section v-if="requisitos.length" :aria-labelledby="`${id}-antes`">
      <h3 :id="`${id}-antes`" :class="titulo">Antes de empezar</h3>
      <ul class="mt-1.5 list-disc space-y-1.5 pl-5">
        <li v-for="(requisito, i) in requisitos" :key="i">
          {{ requisito.texto }}
          <RouterLink
            v-if="requisito.ruta"
            :to="requisito.ruta"
            :aria-label="`${textoDelEnlace(requisito.destino)}: ${requisito.texto}`"
            class="font-medium text-campo-800 underline dark:text-campo-300"
            @click="emit('navegar')"
          >
            {{ textoDelEnlace(requisito.destino) }}
          </RouterLink>
          <span v-else-if="requisito.pedirA" class="text-tierra-600 dark:text-tierra-300">
            <FraseDeQuien :quien="requisito.pedirA" />
          </span>
        </li>
      </ul>
    </section>

    <section v-if="ayuda.pasos?.length" :aria-labelledby="`${id}-pasos`">
      <h3 :id="`${id}-pasos`" :class="titulo">Cómo se hace</h3>
      <ol class="mt-1.5 list-decimal space-y-1.5 pl-5">
        <li v-for="(paso, i) in ayuda.pasos" :key="i">{{ paso }}</li>
      </ol>
    </section>

    <section v-if="ayuda.preguntas?.length" :aria-labelledby="`${id}-preguntas`">
      <h3 :id="`${id}-preguntas`" :class="titulo">Preguntas frecuentes</h3>
      <div class="mt-1.5 divide-y divide-tierra-200 dark:divide-tierra-700">
        <details v-for="(item, i) in ayuda.preguntas" :key="i" class="py-2">
          <summary class="cursor-pointer font-medium">{{ item.pregunta }}</summary>
          <p class="mt-1.5 text-tierra-700 dark:text-tierra-300">{{ item.respuesta }}</p>
        </details>
      </div>
    </section>

    <section v-if="terminos.length" :aria-labelledby="`${id}-terminos`">
      <h3 :id="`${id}-terminos`" :class="titulo">Palabras que conviene saber</h3>
      <dl class="mt-1.5 space-y-2">
        <div v-for="entrada in terminos" :key="entrada.termino">
          <dt class="font-medium">{{ entrada.termino }}</dt>
          <dd class="text-tierra-700 dark:text-tierra-300">{{ entrada.definicion }}</dd>
        </div>
      </dl>
    </section>
  </div>
</template>
