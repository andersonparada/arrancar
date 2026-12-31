<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { AccionConMotivo } from '../../composables/ordenes/usar-ficha-de-orden';

const props = defineProps<{ accion: AccionConMotivo | null; enviando: boolean; error?: string }>();
const emit = defineEmits<{ guardar: [string]; cerrar: [] }>();
const motivo = ref('');

const textos = computed(() =>
  props.accion === 'cerrar'
    ? { titulo: 'Cerrar la orden', efecto: 'Ya no se espera nada más de esta orden.', boton: 'Cerrar la orden' }
    : { titulo: 'Anular la orden', efecto: 'La orden deja de valer. Avísele al proveedor.', boton: 'Anular la orden' },
);
watch(
  () => props.accion,
  () => (motivo.value = ''),
);
</script>

<template>
  <VentanaModal :abierta="accion !== null" :titulo="textos.titulo" @cerrar="emit('cerrar')">
    <form id="motivo-de-la-orden" class="flex flex-col gap-3" @submit.prevent="emit('guardar', motivo)">
      <p class="text-sm">{{ textos.efecto }}</p>
      <CampoTexto v-model="motivo" etiqueta="Motivo" requerido :longitud-maxima="300" :error="error" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Volver</BotonBase>
      <BotonBase
        variante="peligro"
        tipo="submit"
        form="motivo-de-la-orden"
        :cargando="enviando"
        :deshabilitado="!motivo.trim()"
      >
        {{ textos.boton }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
