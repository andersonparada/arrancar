<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import {
  avisoDeLaBodega,
  PREGUNTA_DE_LA_BODEGA,
  type EdicionDeDescarte,
} from '../../composables/factura-electronica/descartes';
import VentanaDeMotivo from '../VentanaDeMotivo.vue';

/** «No la voy a repetir», con motivo; en una devolución, además, dónde quedó la mercadería. */
defineProps<{
  abierta: boolean;
  resumen: string;
  preguntaPorBodega?: boolean;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const edicion = defineModel<EdicionDeDescarte>({ required: true });
defineEmits<{ cerrar: []; guardar: [] }>();
const OPCIONES = [
  { valor: 'no', texto: 'No, no ha vuelto' },
  { valor: 'si', texto: 'Sí, ya está en la bodega' },
];
</script>

<template>
  <VentanaDeMotivo
    v-model="edicion"
    :abierta="abierta"
    titulo="No la voy a repetir"
    :resumen="resumen"
    texto-del-boton="No la voy a repetir"
    :enviando="enviando"
    :errores="errores"
    @cerrar="$emit('cerrar')"
    @guardar="$emit('guardar')"
  >
    <CampoSelector
      v-if="preguntaPorBodega"
      v-model="edicion.mercaderiaEnBodega"
      :etiqueta="PREGUNTA_DE_LA_BODEGA"
      :opciones="OPCIONES"
      requerido
      :error="errores.mercaderiaEnBodega"
    />
    <p v-if="avisoDeLaBodega(edicion)" role="alert" class="text-sm font-medium">{{ avisoDeLaBodega(edicion) }}</p>
  </VentanaDeMotivo>
</template>
