<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeCargos } from '../../composables/cargos/edicion-de-cargos';
import type { PropuestaDeCargos } from '../../servicios/cargos-de-depreciacion.api';
import RenglonesDeCargos from './RenglonesDeCargos.vue';

/** Cargar la depreciación de un mes a los ciclos o a la bolsa común, con la propuesta del servidor y el resumen. */
defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  calculando: boolean;
  falta: string | null;
  resumen: string;
  propuesta: PropuestaDeCargos | null;
  localidades: OpcionDeRegistro[];
  rubros: OpcionDeRegistro[];
  ciclos: OpcionDeRegistro[];
}>();
const emit = defineEmits<{ cerrar: []; cargar: [] }>();
const edicion = defineModel<EdicionDeCargos>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Cargar depreciación del mes" @cerrar="emit('cerrar')">
    <form id="form-cargos" class="space-y-4" @submit.prevent="emit('cargar')">
      <CampoSelector
        v-model="edicion.localidadId"
        etiqueta="Localidad"
        :opciones="localidades"
        requerido
        :error="errores.localidadId"
      />
      <CampoTexto v-model="edicion.mes" etiqueta="Mes" tipo="month" requerido :error="errores.mes" />
      <p v-if="calculando" class="text-sm text-tierra-500" role="status">Calculando la depreciación…</p>
      <RenglonesDeCargos
        v-else-if="propuesta"
        v-model="edicion.decisiones"
        :propuesta="propuesta"
        :rubros="rubros"
        :ciclos="ciclos"
      />
      <p v-if="errores.cargos" class="text-sm text-red-700 dark:text-red-300" role="alert">{{ errores.cargos }}</p>
      <p v-if="resumen" class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">{{ resumen }}</p>
      <p v-else-if="falta" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">{{ falta }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-cargos" :cargando="enviando" :deshabilitado="!!falta">Cargar</BotonBase>
    </template>
  </VentanaModal>
</template>
