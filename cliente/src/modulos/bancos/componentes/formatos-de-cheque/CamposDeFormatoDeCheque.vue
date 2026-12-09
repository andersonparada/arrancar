<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeFormatoDeCheque } from '../../composables/formatos-de-cheque/edicion-de-formato-de-cheque';
import type { ClaveDePlantilla, PlantillaDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import CamposDeMedidasDelFormato from './CamposDeMedidasDelFormato.vue';

/**
 * Todo lo que se arma de un formato: nombre, plantilla de fábrica de la que parte y sus medidas (papel, calibración de
 * la impresora, modo de la fecha y el lugar de cada campo). El esquema de arriba se mueve con lo que se escribe.
 */
const props = defineProps<{
  errores: Record<string, string>;
  problemas: string[];
  plantillas: PlantillaDeCheque[];
}>();
const emit = defineEmits<{ 'cambiar-base': [base: ClaveDePlantilla] }>();
const edicion = defineModel<EdicionDeFormatoDeCheque>({ required: true });

const formato = computed(() => edicion.value.formato);
const opcionesDeBase = computed(() => props.plantillas.map((p) => ({ valor: p.clave, texto: p.nombre })));
const descripcionDeBase = computed(() => props.plantillas.find((p) => p.clave === edicion.value.base)?.descripcion);
</script>

<template>
  <div class="space-y-4">
    <CampoTexto
      v-model="edicion.nombre"
      etiqueta="Nombre del formato"
      requerido
      :longitud-maxima="80"
      :error="errores.nombre"
    />
    <CampoSelector
      :model-value="edicion.base"
      etiqueta="Plantilla de fábrica de la que parte"
      :opciones="opcionesDeBase"
      @update:model-value="$event && emit('cambiar-base', $event)"
    />
    <p v-if="descripcionDeBase" class="-mt-2 text-xs text-tierra-600 dark:text-tierra-300">{{ descripcionDeBase }}</p>
    <p class="rounded-lg bg-trigo-300/30 p-3 text-xs text-tierra-800 dark:bg-trigo-500/10 dark:text-trigo-300">
      Cambiar la plantilla reemplaza todas las medidas por las de la nueva. Las medidas son aproximadas: imprima la
      prueba de alineación en una hoja en blanco y póngala sobre un cheque contra la luz antes de gastar uno real.
    </p>

    <p v-if="!formato" class="text-sm text-tierra-500" role="status">Cargando las plantillas…</p>
    <CamposDeMedidasDelFormato
      v-else
      :model-value="formato"
      :problemas="problemas"
      @update:model-value="edicion.formato = $event"
    />
  </div>
</template>
