<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { hoyEnIso } from '../../composables/labores/formatos';
import type { CuadrillaParaElDia } from '../../servicios/dias-de-cuadrilla.tipos';

/** De qué cuadrilla y qué día: casi siempre ya vienen puestos. La finca sale de la cuadrilla. */
const props = defineProps<{
  cuadrillas: CuadrillaParaElDia[];
  /** Mientras se guarda no se puede cambiar de día. Al cargar sí: la respuesta vieja se descarta. */
  bloqueado?: boolean;
}>();
const cuadrillaId = defineModel<string | null>('cuadrillaId', { required: true });
const fecha = defineModel<string>('fecha', { required: true });
const opciones = computed(() =>
  // «Cuadrilla 2» antes que «Cuadrilla 10».
  [...props.cuadrillas]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
    .map((c) => ({ valor: c.id, texto: `${c.nombre} · ${c.localidadNombre}` })),
);
const escrita = computed({
  get: () => fecha.value,
  set: (v: string | number | null) => (fecha.value = String(v ?? '')),
});
</script>

<template>
  <fieldset class="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" :disabled="bloqueado">
    <legend class="sr-only">Cuadrilla y fecha</legend>
    <CampoSelector v-model="cuadrillaId" etiqueta="Cuadrilla" :opciones="opciones" texto-vacio="Elija la cuadrilla" />
    <CampoTexto v-model="escrita" etiqueta="Fecha" tipo="date" :maximo="hoyEnIso()" />
  </fieldset>
</template>
