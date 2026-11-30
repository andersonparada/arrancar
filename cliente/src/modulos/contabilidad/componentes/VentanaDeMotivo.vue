<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { MotivoPedido } from '../composables/usar-acciones-de-partida';

/** Pide el motivo de anular o reversar; al reversar también deja elegir la fecha (si no, hoy). */
const props = defineProps<{
  pedido: MotivoPedido;
  nombre: string;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const emit = defineEmits<{ cerrar: []; confirmar: [motivo: string, fecha: string | null] }>();
const motivo = ref('');
const fecha = ref('');
const reversa = computed(() => props.pedido === 'reversar');
const titulo = computed(() => `${reversa.value ? 'Reversar' : 'Anular'} ${props.nombre}`);
const explicacion = computed(() =>
  reversa.value
    ? 'Se crea una partida nueva con los montos al revés; la original queda contabilizada.'
    : 'La partida queda anulada y deja de sumar en los libros. No se puede deshacer.',
);
watch(
  () => props.pedido,
  () => {
    motivo.value = '';
    fecha.value = '';
  },
);
</script>

<template>
  <VentanaModal :abierta="pedido !== null" :titulo="titulo" @cerrar="emit('cerrar')">
    <form id="form-motivo" class="space-y-4" @submit.prevent="emit('confirmar', motivo.trim(), fecha || null)">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ explicacion }}</p>
      <CampoTexto
        v-model="motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        contar
        :longitud-maxima="reversa ? 450 : 500"
        :error="errores.motivo"
      />
      <CampoTexto
        v-if="reversa"
        v-model="fecha"
        etiqueta="Fecha de la reversa"
        tipo="date"
        ayuda="Si la deja vacía, se usa hoy."
        :error="errores.fecha"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="form-motivo"
        :variante="reversa ? 'primario' : 'peligro'"
        :cargando="enviando"
        :deshabilitado="!motivo.trim()"
      >
        {{ reversa ? 'Reversar' : 'Anular' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
