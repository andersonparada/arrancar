<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  detallesDeLaResolucionDelLote,
  esClaseRevisada,
  esDevolucionRevisada,
} from '../../composables/embargos/lo-revisado';
import { casillaDeAutorizar } from '../../composables/embargos/casilla-de-autorizar';
import type { usarLoteDeLiberaciones } from '../../composables/embargos/usar-lote-de-liberaciones';
import LoRevisadoDeLiberacion from './LoRevisadoDeLiberacion.vue';

/** Varias liberaciones de una misma resolución: cada una con lo que hay que ver y su casilla. */
const props = defineProps<{ pantalla: ReturnType<typeof usarLoteDeLiberaciones> }>();
const { abierta, detalles, marcadas, enviando } = props.pantalla;
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Liberaciones de una resolución" ancha @cerrar="pantalla.cerrar">
    <p v-if="!detalles" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <section v-if="detalles" class="mb-3 space-y-2 text-sm">
      <h3 class="font-semibold">La resolución</h3>
      <DatosDelRegistro :detalles="detallesDeLaResolucionDelLote(detalles)" />
    </section>
    <ul v-if="detalles" class="divide-y divide-tierra-200 text-sm dark:divide-tierra-700">
      <li v-for="{ autorizacion, loRevisado } in detalles" :key="autorizacion.id" class="space-y-2 py-3">
        <p class="font-semibold wrap-break-word">
          {{ autorizacion.trabajadorNombre }}: {{ formatearMonto(autorizacion.monto) }}
        </p>
        <p class="wrap-break-word">Pidió {{ autorizacion.solicitadaPorNombre }}: {{ autorizacion.motivo }}</p>
        <LoRevisadoDeLiberacion
          v-if="loRevisado && !esDevolucionRevisada(loRevisado) && !esClaseRevisada(loRevisado)"
          :revisado="loRevisado"
        />
        <label class="flex min-h-11 items-start gap-2">
          <input v-model="marcadas" type="checkbox" class="mt-1 size-4" :value="autorizacion.id" />
          {{ casillaDeAutorizar(autorizacion) }}
        </label>
      </li>
    </ul>
    <template #pie>
      <BotonBase variante="secundario" @click="pantalla.cerrar">Cancelar</BotonBase>
      <span v-permiso="'planilla.embargos.autorizar'" class="contents">
        <BotonBase :cargando="enviando" :disabled="!marcadas.length" @click="pantalla.guardar">
          Autorizar las marcadas ({{ marcadas.length }})
        </BotonBase>
      </span>
    </template>
  </VentanaModal>
</template>
