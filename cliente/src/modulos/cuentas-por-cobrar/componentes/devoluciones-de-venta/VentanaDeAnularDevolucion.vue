<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { efectoDeAnularLaDevolucion } from '../../composables/devoluciones-de-venta/efecto-de-anular';
import type { AnulacionEscrita } from '../../composables/devoluciones-de-venta/usar-ficha-de-devolucion';
import { SIN_SABER_QUIEN_AUTORIZA, usarQuienAutoriza } from '../../composables/usar-quien-autoriza';
import type { DevolucionDeVenta } from '../../servicios/devoluciones-de-venta.api';
import type { CausaDeAnulacionDeFactura } from '../../servicios/tipos-de-venta-con-factura';
import type { Venta } from '../../servicios/ventas.api';
import CausaDeLaAnulacion from '../venta-con-factura/CausaDeLaAnulacion.vue';

/** Anular una devolución: qué se deshace, por qué, y en la de factura qué pasó con la nota. */
const props = defineProps<{
  abierta: boolean;
  devolucion: DevolucionDeVenta;
  venta: Venta;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const emit = defineEmits<{ anular: [escrita: AnulacionEscrita]; cerrar: [] }>();
const motivo = ref('');
const causa = ref<CausaDeAnulacionDeFactura | null>(null);
const fecha = ref('');
const efecto = computed(() => efectoDeAnularLaDevolucion(props.devolucion));
// El servidor dice quién puede autorizar: el único con el permiso no lee que se necesita «otra persona».
const quien = usarQuienAutoriza(() =>
  props.abierta ? { cajaId: props.venta.cajaId, accion: 'anular_devolucion_de_venta' } : null,
);
watch(
  () => props.abierta,
  () => {
    motivo.value = fecha.value = '';
    causa.value = null;
  },
);

function anular(): void {
  const porLaSat = causa.value === 'fel_anulada_en_la_sat';
  emit('anular', { motivo: motivo.value, causa: causa.value, fechaDeAnulacionSat: porLaSat ? fecha.value : null });
}
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Anular la devolución" @cerrar="emit('cerrar')">
    <form id="formulario-de-anular-devolucion" class="space-y-4" autocomplete="off" @submit.prevent="anular">
      <p class="rounded-lg bg-red-50 p-3 text-sm text-red-900 dark:bg-red-950 dark:text-red-200" role="note">
        {{ efecto }} {{ quien?.texto ?? SIN_SABER_QUIEN_AUTORIZA }}
      </p>
      <CausaDeLaAnulacion
        v-if="devolucion.clase === 'formal'"
        v-model:causa="causa"
        v-model:fecha="fecha"
        documento="nota"
        :emitida-el="formatearFecha(devolucion.fechaDeLaNota ?? venta.fecha)"
      />
      <CampoTexto
        v-model="motivo"
        etiqueta="Motivo de la anulación"
        :error="errores.motivo"
        :longitud-maxima="300"
        contar
        multilinea
        requerido
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No anular</BotonBase>
      <BotonBase variante="peligro" tipo="submit" form="formulario-de-anular-devolucion" :cargando="enviando">
        Anular la devolución
      </BotonBase>
    </template>
  </VentanaModal>
</template>
