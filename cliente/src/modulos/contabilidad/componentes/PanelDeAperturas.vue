<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck, TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  esCero,
  naturalezaDelSaldo,
  sinSaldos,
  tieneSaldos,
  type AvisoDeApertura,
} from '../composables/aperturas-del-inicio';
import type { VistaPreviaDeAperturas } from '../servicios/inicio.api';
import DesgloseDeApertura from './DesgloseDeApertura.vue';
import ResueltasAMano from './ResueltasAMano.vue';

/**
 * Lo que llevaría la apertura de cada módulo con los saldos del día anterior al inicio y cómo quedaría la cuenta puente.
 * Solo muestra lo que calculó el servidor; armar las aperturas lo decide la página.
 */
const props = defineProps<{
  vista: VistaPreviaDeAperturas | null;
  cargando: boolean;
  fallo: string | null;
  avisos: AvisoDeApertura[];
  armada: boolean;
  puedeArmar: boolean;
  esperaLaCarga: boolean;
  armando: boolean;
}>();
/** El motivo de armar otra vez con anulaciones resueltas a mano. */
const motivo = defineModel<string>('motivo', { default: '' });
defineEmits<{ armar: []; reintentar: [] }>();

const vacia = computed(() => props.vista !== null && sinSaldos(props.vista));
</script>

<template>
  <TarjetaBase class="mt-6 max-w-3xl" aria-labelledby="titulo-aperturas">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 id="titulo-aperturas" class="font-semibold">Apertura de los módulos</h2>
      <InsigniaBase v-if="armada" tono="campo">Armada</InsigniaBase>
    </div>
    <p v-if="vista" class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">
      Saldos al {{ formatearFecha(vista.fechaDeCorte) }}, que se llevan a la partida del
      {{ formatearFecha(vista.fechaDeInicio) }}.
    </p>
    <div v-if="cargando" class="mt-4 h-16 animate-pulse rounded-lg bg-tierra-100 dark:bg-tierra-800" role="status">
      <span class="sr-only">Calculando la vista previa</span>
    </div>
    <div v-else-if="fallo" class="mt-4 text-sm text-red-700 dark:text-red-300" role="alert">
      <p>{{ fallo }}</p>
      <BotonBase class="mt-2" variante="secundario" @click="$emit('reintentar')">Reintentar</BotonBase>
    </div>
    <p v-else-if="!vista" class="mt-2 text-sm text-tierra-600 dark:text-tierra-300">
      Elija la fecha de inicio para ver qué saldos llevaría cada módulo a la apertura.
    </p>
    <template v-else>
      <p v-if="vacia" class="mt-3 text-sm">
        Ningún módulo tiene saldos a esa fecha: no hay nada que llevar a la apertura.
      </p>
      <ul v-if="avisos.length" class="mt-3 space-y-2" aria-label="Avisos de la apertura">
        <li
          v-for="aviso in avisos"
          :key="aviso.texto"
          class="flex items-start gap-2 rounded-lg p-3 text-sm"
          :class="
            aviso.tono === 'alerta'
              ? 'bg-trigo-300/30 text-tierra-900 dark:bg-trigo-500/15 dark:text-trigo-300'
              : 'bg-tierra-100 text-tierra-800 dark:bg-tierra-800 dark:text-tierra-200'
          "
        >
          <TriangleAlert v-if="aviso.tono === 'alerta'" class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{{ aviso.texto }}</span>
        </li>
      </ul>
      <section v-for="m in vista.modulos" :key="m.modulo" class="mt-4" :aria-label="m.nombreDelModulo">
        <div v-if="tieneSaldos(m)" class="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 class="font-medium">{{ m.nombreDelModulo }}</h3>
          <p class="text-sm text-tierra-600 dark:text-tierra-300">
            Saldo {{ naturalezaDelSaldo(m.saldoNeto) }}: {{ formatearMonto(m.saldoNeto.replace('-', '')) }}
          </p>
        </div>
        <DesgloseDeApertura
          v-if="m.desglose?.length"
          :modulo="m.nombreDelModulo"
          :cuentas="m.desglose"
          :fecha-de-corte="vista.fechaDeCorte"
        />
        <ul v-else-if="m.lineas.length" class="mt-1 divide-y divide-tierra-200 dark:divide-tierra-700">
          <li
            v-for="(linea, i) in m.lineas"
            :key="`${linea.rol}-${linea.llave}-${i}`"
            class="flex flex-wrap items-baseline justify-between gap-x-4 py-1.5 text-sm"
          >
            <span class="min-w-0 break-words">{{ linea.etiqueta }}</span>
            <span class="tabular-nums">
              <template v-if="!esCero(linea.debe)">Debe {{ formatearMonto(linea.debe) }}</template>
              <template v-else>Haber {{ formatearMonto(linea.haber) }}</template>
            </span>
          </li>
        </ul>
      </section>
      <p v-if="!vacia" class="mt-4 flex items-center gap-2 text-sm">
        <CircleCheck v-if="esCero(vista.puente.diferencia)" class="size-4 text-campo-600" aria-hidden="true" />
        <TriangleAlert v-else class="size-4 text-trigo-500" aria-hidden="true" />
        Diferencia en la cuenta puente:
        <strong class="tabular-nums">{{ formatearMonto(vista.puente.diferencia) }}</strong>
      </p>
    </template>
    <ResueltasAMano v-if="vista?.resueltasAMano?.casos.length" v-model="motivo" :resueltas="vista.resueltasAMano" />
    <p v-if="esperaLaCarga" class="mt-6 text-sm text-tierra-600 dark:text-tierra-300" role="status">
      La carga inicial sigue abierta: las aperturas se armarán solas cuando la cierre.
    </p>
    <div v-if="puedeArmar" class="mt-6 flex justify-end">
      <BotonBase :cargando="armando" :deshabilitado="cargando || !!fallo" @click="$emit('armar')">
        Armar las aperturas
      </BotonBase>
    </div>
  </TarjetaBase>
</template>
