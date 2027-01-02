<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { procedenciaDelGuardado } from '../../composables/pagos/dinero-guardado-del-pago';
import { textoDelMovimiento } from '../../composables/pagos/opciones-del-pago';
import { usarModulosDelPago } from '../../composables/pagos/usar-opciones-de-pago';
import type { AccionDePago } from '../../composables/pagos/ventana-de-pago';
import type { PagoDeCompra, PagosDeUnDocumento } from '../../servicios/pagos.api';
import {
  ACCIONES_DEL_PAGO as acciones,
  FORMAS,
  nombreDeLaAccion,
  SITUACIONES,
  TEXTOS_DEL_PAGO,
  TONOS_DE_SITUACION,
} from '../../textos-de-compras-pagadas';

/** Cómo va el pago de la factura, sus movimientos y lo que se puede hacer según lo que diga el servidor. */
const props = defineProps<{ pagos: PagosDeUnDocumento; anulado: boolean }>();
const emit = defineEmits<{ abrir: [accion: AccionDePago, pago: PagoDeCompra | null] }>();

const { conVentas } = usarModulosDelPago();
/** De dónde salió el dinero, o el movimiento del banco que lo dice. */
const procedencia = (pago: PagoDeCompra): string | null => {
  if (pago.movimiento) return textoDelMovimiento(pago.movimiento);
  return conVentas ? procedenciaDelGuardado(pago) : null;
};
const porAclarar = computed(() => props.pagos.pagos.find((pago) => pago.forma === 'por_aclarar') ?? null);
const saldo = computed(() => Number(props.pagos.saldo));
const frase = computed(() => {
  if (saldo.value > 0) return `Falta por pagar ${formatearMonto(saldo.value)}.`;
  return saldo.value < 0 ? `El proveedor le debe ${formatearMonto(-saldo.value)}.` : 'No queda nada pendiente.';
});
const titulo = (pago: PagoDeCompra) =>
  `${pago.sentido === 'pago' ? 'Pago' : 'Devolución'} de ${formatearMonto(pago.monto)} · ${formatearFecha(pago.fecha)}`;
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap items-center gap-2">
      <InsigniaBase v-if="!anulado || saldo < 0" :tono="TONOS_DE_SITUACION[pagos.situacion]">
        {{ SITUACIONES[pagos.situacion] }}
      </InsigniaBase>
      <span class="text-sm">{{ frase }}</span>
    </div>

    <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap print:hidden">
      <BotonBase
        v-if="pagos.situacion === 'sin_pagar' && !anulado"
        v-permiso="'libro-de-compras.documentos.crear'"
        @click="emit('abrir', 'yaSePago', null)"
      >
        {{ acciones.yaSePago }}
      </BotonBase>
      <BotonBase
        v-if="porAclarar"
        v-permiso="'libro-de-compras.pagos.aclarar'"
        @click="emit('abrir', 'aclarar', porAclarar)"
      >
        {{ acciones.aclarar }}
      </BotonBase>
      <BotonBase
        v-if="saldo < 0"
        v-permiso="'libro-de-compras.documentos.crear'"
        @click="emit('abrir', 'devolvio', null)"
      >
        {{ acciones.devolvio }}
      </BotonBase>
    </div>

    <ul v-if="pagos.pagos.length" class="space-y-2">
      <li v-for="pago in pagos.pagos" :key="pago.id" class="rounded-lg p-3 ring-1 ring-tierra-200 dark:ring-tierra-700">
        <p class="text-sm font-medium">{{ titulo(pago) }}</p>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          {{ FORMAS[pago.forma] }}
          <template v-if="Number(pago.retencionNoPracticada) > 0">
            · incluye {{ formatearMonto(pago.retencionNoPracticada) }} que no se retuvieron ({{
              pago.tratoDeLaRetencion === 'absorbida' ? 'los paga la empresa' : 'se le cobran al proveedor'
            }})
          </template>
          <template v-if="pago.observacion"> · {{ pago.observacion }}</template>
        </p>
        <p v-if="procedencia(pago)" class="text-sm break-words text-tierra-600 dark:text-tierra-300">
          {{ procedencia(pago) }}
        </p>
        <p v-if="pago.antesDelPrimerConteo" class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">
          {{ TEXTOS_DEL_PAGO.antesDelPrimerConteo }}
        </p>
        <p v-if="pago.sinBancarizar" class="mt-1">
          <InsigniaBase tono="trigo">Efectivo sin bancarizar</InsigniaBase>
        </p>
        <div v-permiso="'libro-de-compras.pagos.corregir'" class="mt-1 flex flex-wrap gap-1 print:hidden">
          <BotonBase variante="fantasma" pequeno @click="emit('abrir', 'corregir', pago)">
            {{ nombreDeLaAccion('corregir', pago.sentido) }}
          </BotonBase>
          <BotonBase variante="fantasma" pequeno @click="emit('abrir', 'quitar', pago)">
            {{ nombreDeLaAccion('quitar', pago.sentido) }}
          </BotonBase>
        </div>
      </li>
    </ul>
  </div>
</template>
