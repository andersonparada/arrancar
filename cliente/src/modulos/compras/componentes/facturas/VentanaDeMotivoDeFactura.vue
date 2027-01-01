<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { PedidoSobreFacturas } from '../../composables/facturas/usar-facturas-de-la-orden';

const props = defineProps<{ pedido: PedidoSobreFacturas | null; enviando: boolean; error?: string }>();
const emit = defineEmits<{ guardar: [motivo: string]; cerrar: [] }>();
const motivo = ref('');
const TEXTOS = {
  desligar: {
    titulo: 'Desligar de la orden',
    explicacion: 'Deja de contar para esta orden. La factura sigue en el libro.',
  },
  aceptar: {
    titulo: 'Aceptar las diferencias',
    explicacion: 'Quedan anotadas con su motivo. Si después crecen, vuelven a avisar.',
  },
  bodega: {
    titulo: 'Ligar en bodega',
    explicacion: 'Lo que llegó después queda facturado con esta factura. Lo ya ligado no cambia.',
  },
} as const;
const textos = computed(() => TEXTOS[props.pedido?.accion ?? 'aceptar']);
/** Al ligar en bodega el motivo solo hace falta si el precio se apartó de lo estimado. */
const opcional = computed(() => props.pedido?.accion === 'bodega');

watch(
  () => props.pedido,
  () => (motivo.value = ''),
);
</script>

<template>
  <VentanaModal :abierta="pedido !== null" :titulo="textos.titulo" @cerrar="emit('cerrar')">
    <form id="motivo-de-factura" class="flex flex-col gap-3" @submit.prevent="emit('guardar', motivo)">
      <p class="text-sm">{{ textos.explicacion }}</p>
      <CampoTexto
        v-model="motivo"
        :etiqueta="opcional ? 'Motivo, si el precio cambió' : 'Motivo'"
        :requerido="!opcional"
        :longitud-maxima="300"
        :error="error"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Volver</BotonBase>
      <BotonBase
        tipo="submit"
        form="motivo-de-factura"
        :cargando="enviando"
        :deshabilitado="!opcional && !motivo.trim()"
      >
        {{ textos.titulo }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
