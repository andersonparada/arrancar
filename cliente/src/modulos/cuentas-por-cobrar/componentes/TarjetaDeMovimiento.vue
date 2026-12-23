<script setup lang="ts">
import { computed } from 'vue';
import { ExternalLink } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Movimiento } from '../servicios/tipos-de-caja';
import { ETIQUETA_DE_CONFIRMACION, ETIQUETA_DEL_MOVIMIENTO } from '../textos';

/** Un movimiento de caja: qué fue, cuánto, con qué y quién lo hizo; se anula con su motivo. */
const props = defineProps<{ movimiento: Movimiento; puedeAnular: boolean }>();
const emit = defineEmits<{ anular: [] }>();

const anulado = computed(() => props.movimiento.estado === 'anulada');
/** El pago de un cliente tiene recibo: se anula desde él, no desde Caja. */
const conRecibo = computed(() => props.movimiento.tipo === 'abono_de_cartera');
const marca = computed(() => {
  if (anulado.value) return { tono: 'rojo' as const, texto: 'Anulado' };
  const { confirmacion } = props.movimiento;
  if (confirmacion === 'no_aplica') return null;
  const tono = confirmacion === 'en_transito' ? 'trigo' : confirmacion === 'confirmado' ? 'campo' : 'rojo';
  return { tono, texto: ETIQUETA_DE_CONFIRMACION[confirmacion] } as const;
});
const detalles = computed(() =>
  [
    { etiqueta: 'Medio', valor: props.movimiento.medio },
    { etiqueta: 'Concepto', valor: props.movimiento.concepto },
    { etiqueta: 'Referencia', valor: props.movimiento.referencia },
    { etiqueta: 'Registrado', valor: formatearFechaHora(props.movimiento.creadoEn) },
    { etiqueta: 'Por', valor: props.movimiento.creadoPor },
  ].filter((detalle) => detalle.valor),
);
</script>

<template>
  <TarjetaBase class="space-y-2" :class="anulado ? 'opacity-70' : ''">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div class="min-w-0">
        <h3 class="font-semibold">{{ ETIQUETA_DEL_MOVIMIENTO[movimiento.tipo] }} #{{ movimiento.numero }}</h3>
        <p v-if="movimiento.descripcion" class="text-sm text-tierra-600 dark:text-tierra-300">
          {{ movimiento.descripcion }}
        </p>
      </div>
      <div class="flex items-center gap-2">
        <InsigniaBase v-if="marca" :tono="marca.tono">{{ marca.texto }}</InsigniaBase>
        <span class="font-semibold tabular-nums" :class="anulado ? 'line-through' : ''">
          {{ formatearMonto(movimiento.monto) }}
        </span>
      </div>
    </div>
    <dl class="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-4">
      <div v-for="detalle in detalles" :key="detalle.etiqueta" class="min-w-0">
        <dt class="text-xs text-tierra-500">{{ detalle.etiqueta }}</dt>
        <dd class="break-words">{{ detalle.valor }}</dd>
      </div>
    </dl>
    <div class="flex flex-wrap items-center gap-2">
      <a
        v-if="movimiento.fotoArchivoId"
        :href="`/api/cuentas-por-cobrar/movimientos/${movimiento.id}/comprobante`"
        target="_blank"
        rel="noopener"
        class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-medium text-campo-700 hover:bg-tierra-100 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-400 dark:hover:bg-tierra-800"
      >
        <ExternalLink class="size-4" aria-hidden="true" />
        Ver comprobante
        <span class="sr-only">(se abre en otra pestaña)</span>
      </a>
      <BotonBase v-if="puedeAnular && !anulado && !conRecibo" variante="secundario" pequeno @click="emit('anular')">
        Anular
        <span class="sr-only">{{ ETIQUETA_DEL_MOVIMIENTO[movimiento.tipo] }} {{ movimiento.numero }}</span>
      </BotonBase>
      <p v-if="conRecibo && !anulado" class="text-xs text-tierra-500">
        Tiene recibo entregado al cliente: no se anula desde Caja.
      </p>
    </div>
  </TarjetaBase>
</template>
