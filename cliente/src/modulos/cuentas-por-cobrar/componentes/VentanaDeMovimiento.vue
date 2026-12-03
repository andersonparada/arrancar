<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { TIPOS_DE_MOVIMIENTO, type EdicionDeMovimiento } from '../composables/edicion-de-movimiento';
import type { ConceptoDeCaja, MedioDePago } from '../servicios/tipos-de-caja';
import CamposDeMovimiento from './CamposDeMovimiento.vue';

/** Registrar un ingreso, gasto, retiro, depósito o traslado en el turno abierto. */
const props = defineProps<{
  abierta: boolean;
  enviando: boolean;
  subiendo: boolean;
  nombreDelComprobante: string | null;
  errores: Record<string, string>;
  medios: readonly MedioDePago[];
  conceptos: readonly ConceptoDeCaja[];
}>();
const edicion = defineModel<EdicionDeMovimiento>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: []; subir: [archivo: File] }>();

const tipo = computed(() => TIPOS_DE_MOVIMIENTO.find((t) => t.tipo === edicion.value.tipo));
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="tipo?.titulo ?? 'Movimiento'" @cerrar="emit('cerrar')">
    <form id="form-de-movimiento" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ tipo?.resumen }}</p>
      <CamposDeMovimiento
        v-model="edicion"
        :medios="props.medios"
        :conceptos="props.conceptos"
        :errores="errores"
        :subiendo="subiendo"
        :nombre-del-comprobante="nombreDelComprobante"
        @subir="emit('subir', $event)"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-movimiento" :cargando="enviando" :deshabilitado="subiendo">
        Registrar
      </BotonBase>
    </template>
  </VentanaModal>
</template>
