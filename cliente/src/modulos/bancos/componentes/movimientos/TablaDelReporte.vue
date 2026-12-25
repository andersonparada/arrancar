<script setup lang="ts">
import { computed } from 'vue';
import { formatearFecha, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import { formatearNumeroDeComprobante } from '../../composables/comunes/numero-de-comprobante';
import { INSIGNIA_DE_APERTURA } from '../../composables/comunes/de-apertura';
import { marcaDeReversion } from '../../composables/movimientos/estado-de-reversion';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { textosDelReporte } from '../../composables/movimientos/ligas-de-movimiento';
import { destinoDeOrigenDelPago, textoDeOrigen } from '../../composables/movimientos/origen-y-causa';
import {
  creditoDeFila,
  debitoDeFila,
  documentoDeFila,
  hayPartidasDeLaCarga,
  LEYENDA_DEL_SALDO_CORRIDO,
} from '../../composables/movimientos/fila-del-reporte';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EquivalenteEnQuetzales from '../comunes/EquivalenteEnQuetzales.vue';
import type { FilaDelReporte, ReporteDeMovimientos } from '../../servicios/movimientos.api';

/**
 * La tabla del reporte: fila de "Saldo anterior" al inicio y "Saldo final" al
 * final cuando hay una cuenta elegida (si no, ninguna columna de saldo). Un movimiento
 * revertido y su inverso se ven juntos, con su marca, y se cancelan en el saldo; solo un
 * cheque anulado a la antigua (mes abierto) va en gris, tachado y sin mover el saldo.
 */
const props = defineProps<{
  reporte: ReporteDeMovimientos;
  conCuenta: boolean;
  /** La moneda de la cuenta elegida (para el saldo anterior y el final); sin ella, quetzales. */
  moneda?: string;
  /** Si el usuario puede y el servidor permite reclasificar esa fila; sin ninguna, no hay columna de acciones. */
  puedeReclasificar: (fila: FilaDelReporte) => boolean;
  /** Si se le puede indicar o cambiar de quién es el dinero. */
  puedeAsignar: (fila: FilaDelReporte) => boolean;
}>();
const emit = defineEmits<{ reclasificar: [fila: FilaDelReporte]; asignar: [fila: FilaDelReporte] }>();
const sesion = usarSesion();
const conAcciones = computed(() =>
  props.reporte.filas.some((f) => props.puedeReclasificar(f) || props.puedeAsignar(f)),
);
/** Con Terceros apagado la columna solo sale si algo quedó guardado. */
const conTercero = computed(() => sesion.moduloActivo('terceros') || props.reporte.filas.some((f) => f.terceroNombre));
const antesDelSaldo = computed(() => 8 + Number(conTercero.value));
const hayMonedaExtranjera = computed(() => props.reporte.filas.some((fila) => fila.moneda !== 'GTQ'));

/**
 * La columna de acciones queda fija al borde derecho: no se pierde al desplazar una tabla ancha. En el celular no, que
 * taparía media pantalla. Los botones van apilados y las celdas estrechas para que los montos quepan a 1366 px.
 */
const PEGADA_A_LA_DERECHA =
  'relative sm:sticky sm:right-0 bg-white px-2 sm:shadow-[-8px_0_8px_-8px_rgb(0_0_0/0.15)] print:hidden dark:bg-tierra-800';

const CLASE_DE_MARCA = {
  Anulado: 'text-red-500',
  Revertido: 'text-amber-600 dark:text-amber-400',
  Reversión: 'text-amber-600 dark:text-amber-400',
};
</script>

<template>
  <div
    class="overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 print:overflow-visible print:shadow-none print:ring-0 dark:bg-tierra-800/60 dark:ring-tierra-700"
  >
    <table class="w-full min-w-[60rem] text-left text-sm">
      <thead class="border-b border-tierra-100 text-xs tracking-wide text-tierra-500 uppercase dark:border-tierra-700">
        <tr>
          <th class="px-2.5 py-3 font-medium">Fecha</th>
          <th class="px-2.5 py-3 font-medium">Cuenta</th>
          <th class="px-2.5 py-3 font-medium">No.</th>
          <th class="px-2.5 py-3 font-medium">Documento</th>
          <th class="px-2.5 py-3 font-medium">Concepto</th>
          <th class="px-2.5 py-3 font-medium">Beneficiario u origen</th>
          <th v-if="conTercero" class="px-2.5 py-3 font-medium">Tercero</th>
          <th class="px-2.5 py-3 text-right font-medium">Débito</th>
          <th class="px-2.5 py-3 text-right font-medium">Crédito</th>
          <th v-if="conCuenta" class="px-2.5 py-3 text-right font-medium">Saldo</th>
          <th v-if="conAcciones" :class="[PEGADA_A_LA_DERECHA, 'py-3 font-medium']">
            <span class="sr-only">Acciones</span>
          </th>
        </tr>
      </thead>
      <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
        <tr v-if="conCuenta" class="bg-tierra-50/60 font-medium dark:bg-tierra-900/40">
          <td class="px-2.5 py-2.5" :colspan="antesDelSaldo">Saldo anterior</td>
          <td class="px-2.5 py-2.5 text-right">{{ formatearMonto(reporte.saldoAnterior, moneda) }}</td>
          <td v-if="conAcciones" class="print:hidden"></td>
        </tr>
        <tr
          v-for="fila in reporte.filas"
          :key="fila.id"
          :class="fila.anuladoEn ? 'text-tierra-400 line-through dark:text-tierra-500' : ''"
        >
          <td class="px-2.5 py-2.5 whitespace-nowrap">{{ formatearFecha(fila.fecha) }}</td>
          <td class="px-2.5 py-2.5">{{ formatearTexto(fila.cuentaBancariaNombre) }}</td>
          <td class="px-2.5 py-2.5 whitespace-nowrap">{{ formatearTexto(formatearNumeroDeComprobante(fila)) }}</td>
          <td class="px-2.5 py-2.5">
            <p>{{ documentoDeFila(fila).titulo }}</p>
            <p v-if="documentoDeFila(fila).subtitulo" class="text-xs text-tierra-500">
              {{ documentoDeFila(fila).subtitulo }}
            </p>
            <p
              v-if="marcaDeReversion(fila)"
              class="text-xs no-underline"
              :class="CLASE_DE_MARCA[marcaDeReversion(fila)!]"
            >
              {{ marcaDeReversion(fila) }}
            </p>
            <p v-if="fila.parteDeApertura" class="text-xs text-tierra-500 no-underline">{{ INSIGNIA_DE_APERTURA }}</p>
          </td>
          <td class="px-2.5 py-2.5">
            <p>{{ formatearTexto(fila.conceptoNombre) }}</p>
            <p v-for="linea in fila.desglose" :key="linea.conceptoId" class="text-xs text-tierra-500 no-underline">
              {{ linea.concepto }}: {{ formatearMonto(linea.monto, fila.moneda) }}
            </p>
            <p v-if="textoDeOrigen(fila)" class="text-xs text-tierra-500 no-underline">
              <RouterLink
                v-if="destinoDeOrigenDelPago(fila) && sesion.puede('cuentas-por-pagar.pagos.ver')"
                :to="destinoDeOrigenDelPago(fila)!"
                class="underline underline-offset-2 print:no-underline"
              >
                {{ textoDeOrigen(fila) }}
              </RouterLink>
              <template v-else>{{ textoDeOrigen(fila) }}</template>
            </p>
            <p v-for="texto in textosDelReporte(fila.ligas)" :key="texto" class="text-xs text-tierra-500 no-underline">
              {{ texto }}
            </p>
          </td>
          <td class="px-2.5 py-2.5">{{ formatearTexto(fila.beneficiario) }}</td>
          <td v-if="conTercero" class="px-2.5 py-2.5">{{ formatearTexto(fila.terceroNombre) }}</td>
          <td class="px-2.5 py-2.5 text-right whitespace-nowrap">
            {{ formatearMonto(debitoDeFila(fila), fila.moneda) }}
            <EquivalenteEnQuetzales
              :moneda="fila.moneda"
              :en-quetzales="fila.montoEnQuetzales"
              :aplica="debitoDeFila(fila) !== null"
            />
          </td>
          <td class="px-2.5 py-2.5 text-right whitespace-nowrap">
            {{ formatearMonto(creditoDeFila(fila), fila.moneda) }}
            <EquivalenteEnQuetzales
              :moneda="fila.moneda"
              :en-quetzales="fila.montoEnQuetzales"
              :aplica="creditoDeFila(fila) !== null"
            />
          </td>
          <td v-if="conCuenta" class="px-2.5 py-2.5 text-right whitespace-nowrap">
            {{ formatearMonto(fila.saldo, fila.moneda) }}
          </td>
          <td v-if="conAcciones" :class="[PEGADA_A_LA_DERECHA, 'py-2.5 whitespace-nowrap no-underline']">
            <div class="flex flex-col items-end gap-1">
              <BotonBase
                v-if="puedeReclasificar(fila)"
                variante="secundario"
                pequeno
                :aria-label="`Reclasificar ${documentoDeFila(fila).titulo} del ${formatearFecha(fila.fecha)}`"
                @click="emit('reclasificar', fila)"
              >
                Reclasificar
              </BotonBase>
              <BotonBase
                v-if="puedeAsignar(fila)"
                variante="fantasma"
                pequeno
                :aria-label="`Indicar de quién es ${documentoDeFila(fila).titulo} del ${formatearFecha(fila.fecha)}`"
                @click="emit('asignar', fila)"
              >
                De quién es
              </BotonBase>
            </div>
          </td>
        </tr>
        <tr v-if="!reporte.filas.length">
          <td
            class="px-2.5 py-6 text-center text-tierra-500"
            :colspan="antesDelSaldo + Number(conCuenta) + Number(conAcciones)"
          >
            No hay movimientos con ese filtro.
          </td>
        </tr>
        <tr v-if="conCuenta" class="bg-tierra-50/60 font-medium dark:bg-tierra-900/40">
          <td class="px-2.5 py-2.5" :colspan="antesDelSaldo">Saldo final</td>
          <td class="px-2.5 py-2.5 text-right">{{ formatearMonto(reporte.saldoFinal, moneda) }}</td>
          <td v-if="conAcciones" class="print:hidden"></td>
        </tr>
      </tbody>
    </table>
  </div>
  <p v-if="hayMonedaExtranjera" class="mt-2 text-xs text-tierra-600 dark:text-tierra-300">
    Cada monto va en la moneda de su cuenta; debajo de los de monedas extranjeras está su equivalente en quetzales al
    tipo de cambio con que se registró.
  </p>
  <p v-if="conCuenta && hayPartidasDeLaCarga(reporte.filas)" class="mt-2 text-xs text-tierra-600 dark:text-tierra-300">
    {{ LEYENDA_DEL_SALDO_CORRIDO }}
  </p>
</template>
