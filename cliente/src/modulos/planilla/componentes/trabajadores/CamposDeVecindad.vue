<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { Ubicacion } from '@/modulos/core/composables/usar-geografia';
import type { Departamento, Municipio } from '@/modulos/core/servicios/geografia.api';

/**
 * Departamento y municipio de vecindad. Las listas las trae quien lo usa (una sola vez para toda la pantalla) y es
 * quien vacía el municipio que ya no pertenece al departamento elegido.
 */
const props = defineProps<{
  errores: Record<string, string>;
  departamentos: Departamento[];
  municipios: Municipio[];
  /** Para varias filas en la misma pantalla: los campos se pegan sin etiquetas largas. */
  compacto?: boolean;
}>();
const vecindad = defineModel<Ubicacion>({ required: true });

const ELIJA = { valor: null, texto: 'Elija una opción' };
const porNombre = (a: { texto: string }, b: { texto: string }): number => a.texto.localeCompare(b.texto, 'es');
const opcionesDeDepartamento = computed(() => [
  ELIJA,
  ...props.departamentos.map((d) => ({ valor: d.codigo, texto: d.nombre })).sort(porNombre),
]);
const opcionesDeMunicipio = computed(() => [
  ELIJA,
  ...props.municipios.map((m) => ({ valor: m.codigo, texto: m.nombre })).sort(porNombre),
]);
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2">
    <CampoSelector
      v-model="vecindad.departamentoCodigo"
      :etiqueta="compacto ? 'Departamento' : 'Departamento de vecindad'"
      requerido
      :opciones="opcionesDeDepartamento"
      :error="errores.vecindadDepartamentoCodigo"
    />
    <CampoSelector
      v-model="vecindad.municipioCodigo"
      :etiqueta="compacto ? 'Municipio' : 'Municipio de vecindad'"
      requerido
      :opciones="opcionesDeMunicipio"
      :deshabilitado="!vecindad.departamentoCodigo"
      :error="errores.vecindadMunicipioCodigo"
    />
  </div>
</template>
