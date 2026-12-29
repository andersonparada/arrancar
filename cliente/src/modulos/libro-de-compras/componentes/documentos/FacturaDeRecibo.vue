<script setup lang="ts">
import { FileCheck2 } from 'lucide-vue-next';
import { computed, toRef } from 'vue';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { usarFacturaDeRecibo } from '../../composables/documentos/usar-factura-de-recibo';
import type { FichaDeDocumento } from '../../servicios/documentos.api';
import { FACTURA_DE_RECIBO as TEXTOS } from '../../textos-de-respaldo';
import VentanaDeFacturaDeRecibo from './VentanaDeFacturaDeRecibo.vue';

/** En la ficha: el enlace entre el recibo y su factura, o el botón para anotarla si el servidor lo permite. */
const props = defineProps<{ ficha: FichaDeDocumento }>();
const emit = defineEmits<{ anotada: [ficha: FichaDeDocumento] }>();
const factura = usarFacturaDeRecibo(toRef(props, 'ficha'), (ficha) => emit('anotada', ficha));
const { abierta, edicion, respuestas, preguntas, revision, problema, dtes, otros, suma, enviando, errores } = factura;
const enlaces = computed(() => [
  ...(props.ficha.facturaDelRecibo ? [{ texto: 'Con factura', ...props.ficha.facturaDelRecibo }] : []),
  ...(props.ficha.recibosRespaldados ?? []).map((recibo) => ({ texto: 'Respalda el recibo', ...recibo })),
]);
const descripcion = computed(
  () => `Recibo de ${props.ficha.nombreEmisor} por ${formatearMonto(props.ficha.totales.total)}`,
);
</script>

<template>
  <p v-for="enlace in enlaces" :key="enlace.id" class="text-sm">
    {{ enlace.texto }}
    <RouterLink
      :to="{ name: 'libro-de-compras.documentos.ficha', params: { documentoId: enlace.id } }"
      class="font-medium text-campo-700 underline dark:text-campo-300"
    >
      {{ enlace.etiqueta }}
    </RouterLink>
  </p>
  <div v-if="ficha.puedeAnotarFactura" v-permiso="'libro-de-compras.documentos.respaldar'">
    <BotonBase :icono="FileCheck2" @click="factura.abrir">{{ TEXTOS.boton }}</BotonBase>
  </div>
  <VentanaDeFacturaDeRecibo
    v-model:edicion="edicion"
    v-model:respuestas="respuestas"
    :abierta="abierta"
    :descripcion="descripcion"
    :dtes="dtes"
    :otros="otros"
    :suma="suma"
    :preguntas="preguntas"
    :revision="revision"
    :problema="problema"
    :errores="errores"
    :enviando="enviando"
    @cerrar="abierta = false"
    @escoger="factura.escoger"
    @revisar="factura.revisar"
    @confirmar="factura.confirmar"
  />
</template>
