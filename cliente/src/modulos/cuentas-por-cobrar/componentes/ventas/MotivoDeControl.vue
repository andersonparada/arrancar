<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { MOTIVO_DE_PEDIDO, MOTIVOS_DE_CONTROL } from '../../composables/reglas-del-mostrador';
import type { MotivoDeControl } from '../../servicios/ventas.api';

/** El motivo de control, que solo aparece cuando el servidor lo exige a esta empresa. */
const props = defineProps<{ esPedido: boolean }>();
const motivo = defineModel<MotivoDeControl | null>('motivo', { required: true });
const texto = defineModel<string>('texto', { required: true });
const opciones = computed(() =>
  [...(props.esPedido ? [MOTIVO_DE_PEDIDO] : []), ...MOTIVOS_DE_CONTROL].map(({ valor, texto: nombre }) => ({
    valor: valor as MotivoDeControl,
    texto: nombre,
  })),
);
</script>

<template>
  <div class="space-y-3">
    <CampoSelector v-model="motivo" etiqueta="Motivo de control" :opciones="opciones" requerido />
    <CampoTexto
      v-if="motivo === 'otro'"
      v-model="texto"
      etiqueta="Detalle del motivo"
      :longitud-maxima="200"
      requerido
    />
  </div>
</template>
