<script setup lang="ts">
import { computed } from 'vue';
import { Users } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { avisoSinTercero, destinoDeSinTercero, nombreDelSaldo } from '../../composables/reportes/auxiliar-sin-tercero';
import type { AuxiliarPorTercero } from '../../servicios/reportes.api';
import MontoConLado from './MontoConLado.vue';
import TablaDeMovimientos from './TablaDeMovimientos.vue';

/**
 * El auxiliar de una cuenta: cada tercero, lo que no tiene tercero y el saldo del Mayor para comparar. Con filtro de
 * tercero (`filtrado`) no se presenta la suma, porque faltan los demás.
 */
const props = defineProps<{
  reporte: AuxiliarPorTercero;
  filtrado: boolean;
  /** Las fechas con que se pidió el reporte, para llevarlas al de movimientos. */
  rango: { desde: string; hasta: string };
}>();

const aviso = computed(() => avisoSinTercero(props.reporte));
const saldo = computed(() => nombreDelSaldo(props.reporte));
const sesion = usarSesion();
const conEnlaceABancos = computed(() => sesion.moduloActivo('bancos') && sesion.puede('bancos.movimientos.ver'));
const RENGLON = 'flex justify-between gap-3';
</script>

<template>
  <div class="space-y-4">
    <p class="font-semibold">{{ reporte.cuentaCodigo }} · {{ reporte.cuentaNombre }}</p>
    <p
      v-if="aviso"
      class="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-800"
      role="status"
    >
      {{ aviso }}
    </p>
    <EstadoVacio
      v-if="!reporte.terceros.length && !reporte.sinTercero"
      :icono="Users"
      titulo="Ningún tercero tiene saldo ni movimiento"
      descripcion="Pruebe con otro rango de fechas u otra cuenta."
    />
    <template v-else>
      <TablaDeMovimientos
        v-for="tercero in reporte.terceros"
        :key="tercero.terceroId"
        :titulo="tercero.nombre"
        :titulo-de-totales="`Totales y ${saldo.toLowerCase()}`"
        :saldo-anterior="tercero.saldoAnterior"
        :movimientos="tercero.movimientos"
        :debe="tercero.debe"
        :haber="tercero.haber"
        :saldo-final="tercero.saldoFinal"
      />
      <TablaDeMovimientos
        v-if="reporte.sinTercero"
        titulo="Sin tercero"
        :saldo-anterior="reporte.sinTercero.saldoAnterior"
        :movimientos="reporte.sinTercero.movimientos"
        :debe="reporte.sinTercero.debe"
        :haber="reporte.sinTercero.haber"
        :saldo-final="reporte.sinTercero.saldoFinal"
      />
      <p v-if="reporte.sinTercero?.porAsignar && conEnlaceABancos" class="text-sm print:hidden">
        Si son notas o cheques,
        <RouterLink
          :to="destinoDeSinTercero(reporte.sinTercero!, rango)"
          class="font-medium underline underline-offset-2"
        >
          indique de quién son en el reporte de movimientos de las cuentas bancarias</RouterLink
        >.
      </p>
      <p v-if="reporte.sinTercero?.movimientosOmitidos" class="text-sm text-tierra-600 dark:text-tierra-300">
        Hay demasiados movimientos sin tercero para listarlos: vea el detalle en el Mayor.
      </p>
      <div class="space-y-1 rounded-xl bg-tierra-50 px-3 py-2 font-semibold dark:bg-tierra-800">
        <template v-if="!filtrado">
          <p :class="RENGLON">
            <span>{{ saldo }} de los terceros mostrados</span>
            <MontoConLado :saldo="reporte.saldoFinal" />
          </p>
          <p v-if="reporte.sinTercero" :class="RENGLON">
            <span>Sin tercero</span>
            <MontoConLado :saldo="reporte.sinTercero.saldoFinal" />
          </p>
        </template>
        <p :class="RENGLON">
          <span>Saldo de la cuenta en el Mayor</span>
          <MontoConLado :saldo="reporte.saldoDelMayor" />
        </p>
      </div>
    </template>
  </div>
</template>
