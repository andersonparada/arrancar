<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { sePuedePagar, veLosMontos, type GrupoDeRetencion } from '../../composables/retenciones/grupos-de-retencion';
import type { LineaDeMas } from '../../servicios/embargos-de-mas.tipos';
import type { Retencion } from '../../servicios/retenciones.tipos';
import LineaRetenida from './LineaRetenida.vue';
import TrasladosRecibidos from './TrasladosRecibidos.vue';

/** Lo retenido para una persona u orden: sus cifras, sus períodos y lo que se puede hacer. */
const props = defineProps<{
  grupo: GrupoDeRetencion;
  conFicha: boolean;
  /** Lo retenido de más por línea, como lo mide el servidor. */
  deMas: Record<string, LineaDeMas>;
}>();
const emit = defineEmits<{
  pagar: [];
  pagarTraslados: [];
  liberar: [linea: Retencion];
  devolver: [linea: Retencion];
}>();

const cifras = () =>
  [
    ['Retenido', props.grupo.retenido],
    ['Pagado', props.grupo.pagado],
    ['En disputa', props.grupo.enDisputa],
    ['Se puede pagar', props.grupo.sePuedePagar],
  ] as const;
</script>

<template>
  <TarjetaBase class="space-y-3">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div class="min-w-0">
        <h2 class="font-semibold wrap-break-word">{{ grupo.titulo }}</h2>
        <p v-if="grupo.referencia" class="text-sm text-tierra-600 dark:text-tierra-300">{{ grupo.referencia }}</p>
      </div>
      <div class="flex flex-wrap gap-1">
        <InsigniaBase v-if="grupo.urgente" tono="rojo">Urgente</InsigniaBase>
        <InsigniaBase v-if="grupo.vencido" tono="trigo">Vencido</InsigniaBase>
        <InsigniaBase v-if="grupo.alimentosEnCero" tono="rojo">Alimentos en cero</InsigniaBase>
      </div>
    </div>
    <dl v-if="grupo.lineas.length" class="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
      <div v-for="[nombre, monto] in cifras()" :key="nombre">
        <dt class="text-tierra-500 dark:text-tierra-400">{{ nombre }}</dt>
        <dd class="font-medium tabular-nums">{{ monto === null ? '—' : formatearMonto(monto) }}</dd>
      </div>
    </dl>
    <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
      <LineaRetenida
        v-for="linea in grupo.lineas"
        :key="linea.lineaId"
        :linea="linea"
        :es-embargo="grupo.esEmbargo"
        :de-mas="deMas[linea.lineaId]"
        @liberar="emit('liberar', linea)"
        @devolver="emit('devolver', linea)"
      />
    </ul>
    <TrasladosRecibidos v-if="grupo.traslados.length" :traslados="grupo.traslados" @pagar="emit('pagarTraslados')" />
    <div class="flex flex-wrap gap-2">
      <span v-if="grupo.lineas.some(sePuedePagar)" v-permiso="'planilla.retenciones.pagar'" class="contents">
        <BotonBase v-if="veLosMontos(grupo)" @click="emit('pagar')">Pagar</BotonBase>
        <p v-else class="self-center text-sm">Para pagar necesita también el permiso de ver montos.</p>
      </span>
      <RouterLink
        v-if="grupo.esEmbargo && conFicha"
        class="self-center text-sm font-medium underline"
        :to="{ name: 'planilla.descuentos.orden', params: { descuentoId: grupo.descuentoId } }"
      >
        Ficha de la orden
      </RouterLink>
    </div>
  </TarjetaBase>
</template>
