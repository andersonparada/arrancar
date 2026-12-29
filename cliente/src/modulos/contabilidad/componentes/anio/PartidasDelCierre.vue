<script setup lang="ts">
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { PartidaDeVistaPrevia } from '../../servicios/ejercicios.api';

/** Tercera parte: las partidas que se harán, plegadas; en celular cada línea se apila y no se desplaza de lado. */
defineProps<{ partidas: PartidaDeVistaPrevia[] }>();
const importe = (valor: string): string => (Number(valor) === 0 ? '—' : formatearMonto(valor));
</script>

<template>
  <TarjetaBase class="space-y-3">
    <h2 class="text-lg font-semibold">3. Partidas que se harán</h2>
    <p v-if="!partidas.length" class="text-sm">No hay ingresos, gastos ni retiros que mover: no se hará ninguna.</p>
    <DetallePlegable v-else>
      <summary class="cursor-pointer text-sm font-medium underline underline-offset-2">
        Ver las partidas (para su contador)
      </summary>
      <section v-for="partida in partidas" :key="partida.tipo" class="mt-3 space-y-1">
        <h3 class="text-sm font-semibold">{{ partida.glosa }} · {{ formatearFecha(partida.fecha) }}</h3>
        <ul class="divide-y divide-tierra-100 text-sm dark:divide-tierra-700">
          <li v-for="linea in partida.lineas" :key="linea.cuentaId" class="py-1.5 sm:flex sm:justify-between sm:gap-3">
            <span class="block min-w-0 wrap-break-word">{{ linea.codigo }} {{ linea.nombre }}</span>
            <span class="flex shrink-0 justify-between gap-4 tabular-nums">
              <span>Debe {{ importe(linea.debe) }}</span>
              <span>Haber {{ importe(linea.haber) }}</span>
            </span>
          </li>
        </ul>
        <p class="text-sm font-medium">Total {{ formatearMonto(partida.total) }}</p>
      </section>
    </DetallePlegable>
  </TarjetaBase>
</template>
