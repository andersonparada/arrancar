<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  NOMBRES_DE_DESTINO,
  NOMBRES_DE_FIRMEZA,
  avisoDeFirmeza,
  camposDeResolucion,
  destinosDe,
  type EdicionDeResolucion,
} from '../../composables/embargos/edicion-de-resolucion';
import { opcionesDe } from '../../composables/embargos/textos-del-oficio';

/** Lo de un levantamiento y lo de «qué hacer con lo retenido». */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeResolucion>({ required: true });
const esLevantamiento = computed(() => camposDeResolucion(edicion.value.tipo).esLevantamiento);
const destinos = computed(() =>
  destinosDe(edicion.value.tipo)
    .map((valor) => ({ valor, texto: NOMBRES_DE_DESTINO[valor] }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
);
const firmezas = opcionesDe(NOMBRES_DE_FIRMEZA);
const pideFirmeza = computed(() => camposDeResolucion(edicion.value.tipo).pideFirmeza);
const aviso = computed(() =>
  edicion.value.destinoDeLoRetenido === 'devolver_al_trabajador' && edicion.value.firmeza === 'no_consta'
    ? avisoDeFirmeza('devolver', edicion.value)
    : null,
);
const firmezaRequerida = computed(
  () => esLevantamiento.value || edicion.value.destinoDeLoRetenido === 'devolver_al_trabajador',
);
</script>

<template>
  <div class="space-y-3">
    <CampoSelector
      v-model="edicion.destinoDeLoRetenido"
      etiqueta="¿Qué ordena sobre lo ya retenido?"
      requerido
      texto-vacio="Elija según la resolución"
      :opciones="destinos"
      :error="errores.destinoDeLoRetenido"
    />
    <template v-if="esLevantamiento">
      <CampoTexto
        v-model="edicion.dejaDeRetenerDesde"
        etiqueta="Dejar de retener desde"
        tipo="date"
        ayuda="La fecha que diga la resolución. Vacía: desde que se recibió."
      />
    </template>
    <CampoSelector
      v-if="pideFirmeza"
      v-model="edicion.firmeza"
      etiqueta="¿Consta que está firme?"
      :requerido="firmezaRequerida"
      texto-vacio="Elija"
      :opciones="firmezas"
      ayuda="Si el oficio no lo dice, elija «No consta». No impide devolver."
      :error="errores.firmeza"
    />
    <p v-if="aviso" role="alert" class="text-sm text-amber-800 dark:text-amber-200">{{ aviso }}</p>
    <CampoInterruptor
      v-model="edicion.llegoDelJuzgado"
      etiqueta="Confirmo que la comunicación llegó del juzgado"
      descripcion="Una copia que trae la persona no basta: confírmela con el juzgado."
    />
    <p v-if="errores.llegoDelJuzgado" class="text-sm text-red-600" role="alert">{{ errores.llegoDelJuzgado }}</p>
  </div>
</template>
