<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeMargen } from '../../composables/mermas/edicion-de-margen';
import { fechaDeHoy } from '../../composables/compartido/fechas';

/** Quién dio el dictamen, cuándo, y su PDF. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeMargen>({ required: true });
const TIPOS = [
  { valor: 'profesional_independiente', texto: 'Profesional independiente' },
  { valor: 'institucion', texto: 'Institución competente' },
];
const hoy = fechaDeHoy();

function alElegir(evento: Event): void {
  edicion.value.archivo = (evento.target as HTMLInputElement).files?.[0] ?? null;
}
</script>

<template>
  <div class="space-y-4">
    <CampoTexto
      v-model="edicion.emisor"
      etiqueta="Quién lo emite"
      requerido
      :longitud-maxima="150"
      :error="errores.emisor"
    />
    <CampoSelector
      v-model="edicion.tipoDeEmisor"
      etiqueta="Es"
      requerido
      :opciones="TIPOS"
      :error="errores.tipoDeEmisor"
    />
    <div v-if="edicion.tipoDeEmisor === 'profesional_independiente'" class="space-y-4">
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoTexto v-model="edicion.profesion" etiqueta="Profesión" :longitud-maxima="100" />
        <CampoTexto v-model="edicion.colegiado" etiqueta="Colegiado n.º" :longitud-maxima="30" />
      </div>
      <CampoInterruptor v-model="edicion.esIndependiente" etiqueta="El experto no es empleado ni socio" />
      <p v-if="errores.esIndependiente" role="alert" class="text-sm text-red-700 dark:text-red-300">
        {{ errores.esIndependiente }}
      </p>
    </div>
    <CampoTexto
      v-model="edicion.fechaDelDictamen"
      etiqueta="Fecha del dictamen"
      tipo="date"
      requerido
      :maximo="hoy"
      :error="errores.fechaDelDictamen"
    />
    <label class="block text-sm font-medium">
      Dictamen en PDF
      <input
        type="file"
        accept="application/pdf"
        required
        :aria-invalid="!!errores.archivo"
        class="mt-1 block w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-tierra-100 file:px-3 file:font-medium dark:file:bg-tierra-700 dark:file:text-tierra-100"
        @change="alElegir"
      />
    </label>
    <p v-if="errores.archivo" role="alert" class="text-sm text-red-700 dark:text-red-300">{{ errores.archivo }}</p>
  </div>
</template>
