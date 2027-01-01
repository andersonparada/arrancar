<script setup lang="ts">
import type { OpcionesDelPago } from '../../composables/pagos/usar-opciones-de-pago';
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { DatosDeLaFactura } from '../../composables/pagos/datos-de-la-factura';
import {
  esDevolucion,
  pideLaSalidaAMano,
  pideMotivo,
  resumenDeLaVentana,
  tituloDeLaVentana,
  type VentanaDePago,
} from '../../composables/pagos/ventana-de-pago';
import type { PagosDeUnDocumento } from '../../servicios/pagos.api';
import CamposDelPago from './CamposDelPago.vue';
import PreguntaDeSalidaAMano from './PreguntaDeSalidaAMano.vue';
import { usarModulosDelPago } from '../../composables/pagos/usar-opciones-de-pago';
import { TEXTOS_DEL_PAGO as textos } from '../../textos-de-compras-pagadas';

/** «Ya se pagó», «Aclarar», «Corregir», «Quitar» y «Ya me lo devolvió». */
const props = defineProps<{
  pagos: PagosDeUnDocumento;
  factura?: DatosDeLaFactura;
  opciones: OpcionesDelPago;
  errores: Record<string, string>;
  pendientes: string[];
  enviando: boolean;
}>();
const ventana = defineModel<VentanaDePago>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const motivo = computed(() => pideMotivo(ventana.value));
const { conVentas } = usarModulosDelPago();
const aMano = computed(() => pideLaSalidaAMano(ventana.value, conVentas));
/** «Todavía no» anuló la salida: no hay nada que guardar. */
const soloCerrar = computed(() => aMano.value && ventana.value.salidaAManoAnulada === 'no');
function guardar(): void {
  if (soloCerrar.value) emit('cerrar');
  else if (!props.pendientes.length) emit('guardar');
}
</script>

<template>
  <VentanaModal :abierta="ventana.abierta" :titulo="tituloDeLaVentana(ventana)" @cerrar="emit('cerrar')">
    <form id="form-pago" class="space-y-4" novalidate @submit.prevent="guardar">
      <p class="text-sm">{{ resumenDeLaVentana(ventana, pagos) }}</p>
      <PreguntaDeSalidaAMano v-if="aMano" v-model="ventana.salidaAManoAnulada" :error="errores.salidaAManoAnulada" />
      <CamposDelPago
        v-if="ventana.accion !== 'quitar' && !soloCerrar"
        v-model="ventana.edicion"
        :opciones="opciones"
        :factura="factura"
        :devolucion="esDevolucion(ventana)"
        :aclarar="ventana.accion === 'aclarar'"
        :errores="errores"
      />
      <CampoTexto
        v-if="motivo && !soloCerrar"
        v-model="ventana.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        :longitud-maxima="300"
        :error="errores.motivo"
      />
      <p v-if="pendientes.length && !soloCerrar" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
        Falta: {{ pendientes.join(', ') }}.
      </p>
    </form>
    <template #pie>
      <BotonBase v-if="!soloCerrar" variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="form-pago"
        :variante="ventana.accion === 'quitar' ? 'peligro' : undefined"
        :cargando="enviando"
        :deshabilitado="!soloCerrar && pendientes.length > 0"
      >
        {{ soloCerrar ? textos.cerrarSinGuardar : tituloDeLaVentana(ventana) }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
