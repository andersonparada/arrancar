<script setup lang="ts">
import type { OpcionesDelPago } from '../../composables/pagos/usar-opciones-de-pago';
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { DatosDeLaFactura } from '../../composables/pagos/datos-de-la-factura';
import {
  esDevolucion,
  pideMotivo,
  resumenDeLaVentana,
  tituloDeLaVentana,
  type VentanaDePago,
} from '../../composables/pagos/ventana-de-pago';
import type { PagosDeUnDocumento } from '../../servicios/pagos.api';
import CamposDelPago from './CamposDelPago.vue';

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
const guardar = () => (props.pendientes.length ? undefined : emit('guardar'));
</script>

<template>
  <VentanaModal :abierta="ventana.abierta" :titulo="tituloDeLaVentana(ventana)" @cerrar="emit('cerrar')">
    <form id="form-pago" class="space-y-4" novalidate @submit.prevent="guardar">
      <p class="text-sm">{{ resumenDeLaVentana(ventana, pagos) }}</p>
      <CamposDelPago
        v-if="ventana.accion !== 'quitar'"
        v-model="ventana.edicion"
        :opciones="opciones"
        :factura="factura"
        :devolucion="esDevolucion(ventana)"
        :aclarar="ventana.accion === 'aclarar'"
        :errores="errores"
      />
      <CampoTexto
        v-if="motivo"
        v-model="ventana.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        :longitud-maxima="300"
        :error="errores.motivo"
      />
      <p v-if="pendientes.length" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
        Falta: {{ pendientes.join(', ') }}.
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="form-pago"
        :variante="ventana.accion === 'quitar' ? 'peligro' : undefined"
        :cargando="enviando"
        :deshabilitado="pendientes.length > 0"
      >
        {{ tituloDeLaVentana(ventana) }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
