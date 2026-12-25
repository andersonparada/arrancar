<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { resumenDeLaResolucion } from '../../composables/reportes/resolucion-de-hecho';

/** Marcar resuelto un pendiente que se atendió a mano; el motivo queda a la vista y en la auditoría. */
defineProps<{
  abierta: boolean;
  codigo: string | null;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const motivo = defineModel<string>('motivo', { required: true });
const partida = defineModel<string>('partida', { required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Marcar resuelto" @cerrar="emit('cerrar')">
    <form id="form-resolucion" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm" role="note">{{ resumenDeLaResolucion(codigo) }}</p>
      <CampoTexto
        v-model="motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        contar
        :longitud-maxima="300"
        ayuda="Qué partida hizo, o por qué no hace falta."
        :error="errores.motivo"
      />
      <CampoTexto
        v-model="partida"
        etiqueta="Número de la partida (opcional)"
        :longitud-maxima="30"
        :error="errores.partida"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-resolucion" :cargando="enviando">Marcar resuelto</BotonBase>
    </template>
  </VentanaModal>
</template>
