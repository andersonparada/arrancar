<script setup lang="ts">
import { computed } from 'vue';
import { Undo2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import { esNotaDeCredito } from '../../composables/recepciones/agrupar-lineas';
import { textoDeCausa } from '../../composables/recepciones/filtros-de-descartadas';
import type { LineaDescartada } from '../../servicios/recepciones.api';

/** Una línea descartada: de qué documento es, por qué se apartó, quién lo hizo y el botón para devolverla. */
const props = defineProps<{ linea: LineaDescartada; devolviendo: boolean }>();
const emit = defineEmits<{ devolver: [linea: LineaDescartada] }>();
const causa = computed(() => textoDeCausa(props.linea));
</script>

<template>
  <TarjetaBase class="space-y-2">
    <div class="min-w-0">
      <p class="font-semibold">
        {{ linea.documento }} · línea {{ linea.numeroDeLinea }}
        <InsigniaBase v-if="esNotaDeCredito(linea)" tono="trigo">Nota de crédito</InsigniaBase>
      </p>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ linea.proveedorNombre }} · {{ formatearFecha(linea.fechaEmision) }}
      </p>
    </div>
    <div class="min-w-0 text-sm break-words">
      <p class="font-medium">{{ linea.conceptoNombre }} · {{ formatearMonto(linea.costo) }}</p>
      <p v-if="linea.monto" class="font-medium">Resto de {{ formatearMonto(linea.monto) }}</p>
      <p v-if="linea.notaCompensada">Lo cubre la nota de crédito {{ linea.notaCompensada }}</p>
      <p v-if="linea.descripcion" class="text-tierra-600 dark:text-tierra-300">{{ linea.descripcion }}</p>
      <p>Motivo: {{ linea.motivo }}</p>
      <p v-if="causa" :class="linea.sinCausa && 'rounded-lg bg-trigo-300/30 px-2 py-1 dark:bg-trigo-500/20'">
        {{ linea.sinCausa ? causa : `Causa: ${causa}` }}
      </p>
      <p class="text-xs text-tierra-500">
        Descartada el {{ formatearFechaHora(linea.descartadaEn) }}
        <template v-if="linea.descartadaPorNombre">por {{ linea.descartadaPorNombre }}</template>
      </p>
    </div>
    <div v-permiso="'inventarios.recepciones.descartar'" class="flex justify-end">
      <BotonBase
        variante="secundario"
        pequeno
        class="min-h-11 w-full sm:w-auto"
        :icono="Undo2"
        :cargando="devolviendo"
        @click="emit('devolver', linea)"
      >
        Devolver a la bandeja
      </BotonBase>
    </div>
  </TarjetaBase>
</template>
