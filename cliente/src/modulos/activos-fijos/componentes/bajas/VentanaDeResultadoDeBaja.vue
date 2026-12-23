<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { ORIGENES_DEL_COSTO_FISCAL } from '../../composables/bajas/edicion-de-baja';
import { numeroDelActa } from '../../composables/bajas/edicion-del-acta';
import type { Baja } from '../../servicios/bajas.api';
import ListaDeAvisosDeBaja from './ListaDeAvisosDeBaja.vue';

/** Lo que quedó al dar de baja: el número del acta, el resultado de la venta y los avisos fiscales para leerlos. */
const props = defineProps<{ baja: Baja | null; parcial?: boolean }>();
const emit = defineEmits<{ cerrar: [] }>();
const conBancos = usarSesion().moduloActivo('bancos');
const origen = computed(() =>
  props.baja?.acto.origenDelCostoFiscal ? ORIGENES_DEL_COSTO_FISCAL[props.baja.acto.origenDelCostoFiscal] : null,
);
</script>

<template>
  <VentanaModal :abierta="baja !== null" titulo="Baja registrada" @cerrar="emit('cerrar')">
    <div v-if="baja" class="space-y-4 text-sm">
      <p>
        Acta {{ numeroDelActa(baja.anioDeNumero, baja.numero) }} registrada.
        <RouterLink
          :to="{ name: 'activos-fijos.acta-de-baja', params: { bajaId: baja.id } }"
          class="font-medium text-campo-700 underline dark:text-campo-400"
        >
          Imprimirla y subir la firmada
        </RouterLink>
      </p>
      <p v-if="baja.activo && parcial" class="rounded-xl bg-tierra-100 p-3 dark:bg-tierra-800">
        Se separaron {{ baja.activo.cantidad }} piezas en el activo nuevo {{ baja.activo.codigo }}, que es el que quedó
        dado de baja. El activo original sigue con el resto.
      </p>
      <dl
        v-if="baja.acto.precio !== null"
        class="grid grid-cols-2 gap-2 rounded-xl bg-tierra-100 p-3 dark:bg-tierra-800"
      >
        <dt>Precio sin IVA</dt>
        <dd class="text-right">{{ formatearMonto(baja.acto.precio) }}</dd>
        <dt>Resultado contable</dt>
        <dd class="text-right">{{ formatearMonto(baja.acto.resultadoContable ?? '0') }}</dd>
        <dt>Costo fiscal</dt>
        <dd class="text-right">{{ formatearMonto(baja.acto.costoFiscal) }}</dd>
        <dt>Resultado fiscal</dt>
        <dd class="text-right">{{ formatearMonto(baja.acto.resultadoFiscal ?? '0') }}</dd>
      </dl>
      <p v-if="origen" class="text-tierra-600 dark:text-tierra-300">Costo fiscal: {{ origen }}.</p>
      <p v-if="baja.acto.precio !== null && conBancos" class="text-tierra-600 dark:text-tierra-300">
        El cobro no se registra aquí: regístrelo en Bancos como depósito con el concepto «Venta de activo».
      </p>
      <ListaDeAvisosDeBaja :avisos="baja.avisos" />
    </div>
    <template #pie>
      <BotonBase @click="emit('cerrar')">Entendido</BotonBase>
    </template>
  </VentanaModal>
</template>
