<script setup lang="ts">
import { Undo2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import { restaDelCosto } from '../../composables/bandeja/lineas-de-bandeja';
import { nombreDeLinea } from '../../composables/bandeja/textos-de-bandeja';
import { OPCIONES_DE_CAUSA } from '../../composables/salidas/textos-de-salidas';
import type { LineaDescartada } from '../../servicios/bandeja.api';

/** Una línea apartada de la bandeja: qué era, por qué se descartó, quién y cuándo, y cómo devolverla. */
defineProps<{ linea: LineaDescartada; devolviendo: boolean }>();
const emit = defineEmits<{ devolver: [linea: LineaDescartada] }>();
</script>

<template>
  <TarjetaBase>
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p class="font-medium wrap-break-word">{{ linea.descripcion || linea.conceptoNombre }}</p>
          <InsigniaBase v-if="restaDelCosto(linea)" tono="tierra">Resta del costo</InsigniaBase>
        </div>
        <p class="text-sm wrap-break-word text-tierra-600 dark:text-tierra-300">
          {{ nombreDeLinea(linea) }} · {{ linea.proveedorNombre }} · {{ formatearFecha(linea.fechaEmision) }}
        </p>
        <p class="text-xs text-tierra-500">{{ linea.conceptoNombre }}</p>
      </div>
      <p class="font-semibold tabular-nums">{{ formatearMonto(linea.costo) }}</p>
    </div>
    <dl class="mt-2 space-y-0.5 text-sm wrap-break-word">
      <div>
        <dt class="inline text-tierra-500">Motivo:</dt>
        <dd class="inline">{{ linea.motivo }}</dd>
      </div>
      <div v-if="linea.causa">
        <dt class="inline text-tierra-500">Causa:</dt>
        <dd class="inline">{{ OPCIONES_DE_CAUSA[linea.causa] }}</dd>
      </div>
      <div v-if="linea.conceptoDeGastoNombre">
        <dt class="inline text-tierra-500">Se tomó como gasto de:</dt>
        <dd class="inline">{{ linea.conceptoDeGastoNombre }}</dd>
      </div>
    </dl>
    <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
      <p class="text-xs text-tierra-500">
        Descartada{{ linea.descartadaPorNombre ? ` por ${linea.descartadaPorNombre}` : '' }} el
        {{ formatearFechaHora(linea.descartadaEn) }}
      </p>
      <BotonBase
        v-permiso="'activos-fijos.bandeja.descartar'"
        variante="secundario"
        pequeno
        :icono="Undo2"
        :cargando="devolviendo"
        :aria-label="`Devolver a la bandeja la ${nombreDeLinea(linea)}`"
        @click="emit('devolver', linea)"
      >
        Devolver a la bandeja
      </BotonBase>
    </div>
  </TarjetaBase>
</template>
