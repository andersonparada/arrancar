<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { avisoDelMotivo, VARIABLE_DEL_SEPTIMO } from '../../composables/faltas/septimo-con-falta';
import { MOTIVOS_DE_AUSENCIA } from '../../composables/novedades/novedades-de-captura';
import type { usarConceptosDeCaptura } from '../../composables/novedades/usar-conceptos-de-captura';
import type { MotivoDeAusencia } from '../../servicios/novedades.api';

/**
 * Con qué conceptos se pagan los días, las horas extra y las unidades, y qué motivo llevan las faltas. Si solo hay un
 * concepto posible ya viene elegido. Los conceptos se crean en «Conceptos».
 */
const props = defineProps<{ conceptos: ReturnType<typeof usarConceptosDeCaptura> }>();
const { opciones, dia, horas, unidades, motivo, cargando, fallo } = props.conceptos;

const motivos = (Object.entries(MOTIVOS_DE_AUSENCIA) as [MotivoDeAusencia, string][])
  .map(([valor, texto]) => ({ valor, texto }))
  .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

const sesion = usarSesion();
const advertencia = computed(() =>
  avisoDelMotivo(motivo.value, sesion.config<string>(VARIABLE_DEL_SEPTIMO, 'proporcional') === 'se_pierde'),
);
</script>

<template>
  <p v-if="fallo" class="mb-3 text-sm text-red-700 dark:text-red-300" role="alert">{{ fallo }}</p>
  <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <div>
      <CampoSelector
        v-model="dia"
        etiqueta="Día trabajado"
        :opciones="opciones.dia"
        :deshabilitado="!opciones.dia.length"
        texto-vacio="Elija un concepto"
      />
      <p v-if="!opciones.dia.length && !cargando && !fallo" class="mt-1 text-xs text-tierra-600 dark:text-tierra-300">
        No hay un concepto de ingreso «por día». Créelo en Conceptos.
      </p>
    </div>
    <CampoSelector
      v-model="horas"
      etiqueta="Horas extra"
      :opciones="opciones.horas"
      :deshabilitado="!opciones.horas.length"
      texto-vacio="Sin elegir"
    />
    <CampoSelector
      v-model="unidades"
      etiqueta="Unidades (destajo)"
      :opciones="opciones.unidades"
      :deshabilitado="!opciones.unidades.length"
      texto-vacio="Sin elegir"
    />
    <CampoSelector v-model="motivo" etiqueta="Motivo de las faltas" :opciones="motivos" />
  </div>
  <p v-if="advertencia" class="mt-2 text-sm text-red-700 dark:text-red-300" role="alert">
    {{ advertencia }} Si hay faltas y permisos el mismo día, guárdelos en dos tandas.
  </p>
</template>
