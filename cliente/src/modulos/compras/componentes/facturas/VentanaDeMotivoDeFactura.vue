<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { PedidoSobreFacturas } from '../../composables/facturas/usar-facturas-de-la-orden';

const props = defineProps<{ pedido: PedidoSobreFacturas | null; enviando: boolean; error?: string }>();
const emit = defineEmits<{ guardar: [motivo: string]; cerrar: [] }>();
const motivo = ref('');
const desligar = computed(() => props.pedido?.accion === 'desligar');
const titulo = computed(() => (desligar.value ? 'Desligar de la orden' : 'Aceptar las diferencias'));

watch(
  () => props.pedido,
  () => (motivo.value = ''),
);
</script>

<template>
  <VentanaModal :abierta="pedido !== null" :titulo="titulo" @cerrar="emit('cerrar')">
    <form id="motivo-de-factura" class="flex flex-col gap-3" @submit.prevent="emit('guardar', motivo)">
      <p class="text-sm">
        {{
          desligar
            ? 'Deja de contar para esta orden. La factura sigue en el libro.'
            : 'Quedan anotadas con su motivo. Si después crecen, vuelven a avisar.'
        }}
      </p>
      <CampoTexto v-model="motivo" etiqueta="Motivo" requerido :longitud-maxima="300" :error="error" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Volver</BotonBase>
      <BotonBase tipo="submit" form="motivo-de-factura" :cargando="enviando" :deshabilitado="!motivo.trim()">
        {{ titulo }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
