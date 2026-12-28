<script setup lang="ts">
import { computed, watch } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { avisoAlElegir, opcionesDeInstalacion } from '../../composables/instalaciones/instalacion-del-lote';
import type { EdicionDeLote } from '../../composables/lotes/edicion-de-lote';
import type { InstalacionParaElegir } from '../../servicios/catalogos.api';

/** Dónde está el lote: solo aparece si su finca lleva instalaciones. */
const props = defineProps<{ instalaciones: InstalacionParaElegir[]; error?: string }>();
const edicion = defineModel<EdicionDeLote>({ required: true });

const opciones = computed(() => opcionesDeInstalacion(props.instalaciones, edicion.value));
const aviso = computed(() => avisoAlElegir(props.instalaciones, edicion.value));
// En un lote nuevo, al cambiar de finca se olvida la instalación de la otra.
watch(
  () => edicion.value.localidadId,
  () => {
    if (edicion.value.id === null) edicion.value.instalacionId = null;
  },
);
</script>

<template>
  <div v-if="opciones.length" class="space-y-1">
    <CampoSelector v-model="edicion.instalacionId" etiqueta="Instalación" :opciones="opciones" :error="error" />
    <p v-if="aviso" class="text-sm text-amber-700 dark:text-amber-400" role="status">{{ aviso }}</p>
  </div>
</template>
