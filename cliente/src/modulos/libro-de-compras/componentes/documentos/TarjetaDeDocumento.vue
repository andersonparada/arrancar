<script setup lang="ts">
import { computed } from 'vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import {
  detallesDeTarjeta,
  textoDeEstado,
  textoSinFactura,
  tituloDeDocumento,
  tonoDeEstado,
} from '../../composables/documentos/detalles-de-documento';
import type { DocumentoEnLista } from '../../servicios/documentos.api';
import { textoDelPago, TONOS_DE_SITUACION } from '../../textos-de-compras-pagadas';

const props = defineProps<{ documento: DocumentoEnLista }>();
const sinFactura = computed(() => textoSinFactura(props.documento));
const destino = computed(() => ({
  name: 'libro-de-compras.documentos.ficha',
  params: { documentoId: props.documento.id },
}));
</script>

<template>
  <TarjetaDeRegistro
    :titulo="tituloDeDocumento(documento)"
    :detalles="detallesDeTarjeta(documento)"
    permiso="libro-de-compras.documentos.ver"
    :destino="destino"
    :class="documento.estado === 'anulado' ? 'opacity-80' : ''"
  >
    <template #destacado>
      <p class="truncate text-sm text-tierra-600 dark:text-tierra-300">{{ documento.nombreEmisor }}</p>
      <div class="mt-1.5 flex flex-wrap gap-1.5">
        <InsigniaBase :tono="tonoDeEstado(documento.estado)">{{ textoDeEstado(documento.estado) }}</InsigniaBase>
        <InsigniaBase
          v-if="documento.pago && documento.estado === 'vigente'"
          :tono="TONOS_DE_SITUACION[documento.pago.situacion]"
        >
          {{ textoDelPago(documento.pago) }}
        </InsigniaBase>
        <InsigniaBase v-if="!documento.muestraEnReportesSat" tono="trigo">Fuera de reportes SAT</InsigniaBase>
        <InsigniaBase v-if="documento.factura" tono="campo">Con factura {{ documento.factura }}</InsigniaBase>
        <InsigniaBase v-if="documento.respaldaUnRecibo" tono="campo">Factura de recibo</InsigniaBase>
        <InsigniaBase v-if="sinFactura" tono="tierra">{{ sinFactura }}</InsigniaBase>
      </div>
    </template>
  </TarjetaDeRegistro>
</template>
