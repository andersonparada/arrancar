<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import type { EdicionDeMuertes } from '../../composables/cabezas/edicion-de-muertes';
import { NOMBRES_DE_CAUSA } from '../../composables/salidas/textos-de-salidas';

/** Muertes y descartes del día: dos números grandes; la causa solo aparece si el servidor la pide. */
defineProps<{ errores: Record<string, string>; categorias: { valor: string; texto: string }[]; aviso: string }>();
const edicion = defineModel<EdicionDeMuertes>({ required: true });

const causas = Object.entries(NOMBRES_DE_CAUSA)
  .map(([valor, texto]) => ({ valor, texto }))
  .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
const causa = computed<string | null>({
  get: () => edicion.value.causa,
  set: (valor) => (edicion.value.causa = valor as EdicionDeMuertes['causa']),
});

const raiz = ref<HTMLElement | null>(null);
onMounted(() => raiz.value?.querySelector('input')?.focus());
</script>

<template>
  <div class="space-y-4">
    <div ref="raiz" class="grid grid-cols-2 gap-3">
      <CampoTexto
        v-model="edicion.muertes"
        etiqueta="Muertes"
        modo-de-entrada="numeric"
        autocompletar="off"
        :error="errores.muertes"
      />
      <CampoTexto
        v-model="edicion.descartes"
        etiqueta="Descartes (sacrificados, no vendidos)"
        ayuda="Sacrificados por enfermos o lastimados. Si se mató para comer o se regaló, no lo anote aquí: avise a quien registra las bajas."
        modo-de-entrada="numeric"
        autocompletar="off"
        :error="errores.descartes"
      />
    </div>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <CampoSelector
        v-if="categorias.length > 1"
        v-model="edicion.categoria"
        etiqueta="Qué eran"
        :opciones="categorias"
        requerido
        :error="errores.categoria"
      />
      <CampoTexto v-model="edicion.fecha" etiqueta="Día" tipo="date" :maximo="hoyEnIso()" :error="errores.fecha" />
    </div>
    <fieldset v-if="edicion.pideCausa" class="space-y-3 rounded-xl border border-trigo-400 p-3">
      <legend class="px-1 text-sm font-medium">Diga de qué murieron</legend>
      <p class="text-sm" role="alert">{{ aviso }}</p>
      <CampoSelector v-model="causa" etiqueta="Causa" :opciones="causas" requerido :error="errores.causa" />
      <CampoTexto
        v-model="edicion.detalleDeCausa"
        etiqueta="Qué pasó (opcional, salvo con «Otra»)"
        :longitud-maxima="300"
        :error="errores.detalleDeCausa"
      />
    </fieldset>
  </div>
</template>
