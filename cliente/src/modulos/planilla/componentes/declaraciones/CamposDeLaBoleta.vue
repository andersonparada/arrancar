<script setup lang="ts">
import { computed } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { boletaEstimada, difiereDelEstimado } from '../../composables/declaraciones/cuota-minima';
import type { EdicionDePresentacion } from '../../composables/declaraciones/edicion-de-declaracion';
import type { Declaracion } from '../../servicios/declaraciones.tipos';

/** La cifra del portal del IGSS, que es la única que se asienta y se paga, con lo que el sistema estimaba. */
const props = defineProps<{ declaracion: Declaracion; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDePresentacion>({ required: true });
const estimada = computed(() => boletaEstimada(props.declaracion));
const pideMotivo = computed(() => difiereDelEstimado(props.declaracion, edicion.value));
</script>

<template>
  <div class="space-y-4">
    <p v-if="estimada !== null" class="text-sm text-tierra-700 dark:text-tierra-200">
      Estimado: {{ formatearMonto(estimada) }} sin recargos. Manda la cifra del portal.
    </p>
    <CampoTexto
      v-model="edicion.totalDeLaBoleta"
      etiqueta="Total de la boleta del IGSS"
      tipo="number"
      requerido
      :error="errores.totalDeLaBoleta"
      ayuda="Cópielo del portal, con los recargos si los trae."
    />
    <CampoTexto
      v-model="edicion.recargos"
      etiqueta="Recargos, si los trae"
      tipo="number"
      :error="errores.recargos"
      ayuda="Mora y gastos administrativos que vienen dentro del total."
    />
    <CampoTexto
      v-if="pideMotivo"
      v-model="edicion.motivoDelAjuste"
      etiqueta="Motivo de la diferencia con el estimado"
      :longitud-maxima="300"
      :error="errores.motivoDelAjuste"
      ayuda="Por ejemplo: usó el mes completo, otra circunscripción, prorrateó distinto o cambió una fecha de alta o baja."
    />
  </div>
</template>
