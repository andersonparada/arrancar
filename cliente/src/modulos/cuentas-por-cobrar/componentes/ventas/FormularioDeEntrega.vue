<script setup lang="ts">
import { computed } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearCantidadDeInventario, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CreditoDelCliente } from '../../servicios/mostrador.api';
import { hayPagosPorRevisar, type MedioParaCobrar, type PagoEnEdicion } from '../../composables/edicion-de-cobro';
import type { CambioDeLotes } from '../../composables/lotes-de-la-linea';
import type { ParteEnPantalla } from '../../composables/lotes-en-pantalla';
import LotesDeLaParte from '../lotes/LotesDeLaParte.vue';
import type { MotivoDeControl as Motivo, Venta } from '../../servicios/ventas.api';
import MotivoDeControl from './MotivoDeControl.vue';
import PagosDeLaVenta from './PagosDeLaVenta.vue';

/** Lo que se va a entregar, los lotes, lo que se cobra y lo que quedará debiendo. */
const props = defineProps<{
  venta: Venta;
  lotes: { lineaId: string; parte: ParteEnPantalla; aviso: string | null }[];
  medios: MedioParaCobrar[];
  soloEfectivo?: boolean;
  seCobra: boolean;
  /** Por qué no se puede cobrar aquí, si es el caso. */
  avisoDeCobro: string | null;
  falta: number;
  cobrado: number;
  motivoPedido: boolean;
  credito: CreditoDelCliente | null;
}>();
const pagos = defineModel<PagoEnEdicion[]>('pagos', { required: true });
const motivo = defineModel<Motivo | null>('motivo', { required: true });
const motivoTexto = defineModel<string>('motivoTexto', { required: true });
defineEmits<{ agregar: [monto: number]; lotes: [lineaId: string, cambio: CambioDeLotes] }>();

const enMonto = (centavos: number) => formatearMonto(centavosATexto(centavos));
const porRevisar = computed(() => props.seCobra && hayPagosPorRevisar(pagos.value, props.medios));
const quedaDebiendo = computed(() =>
  props.venta.condicion === 'contado' || porRevisar.value ? 0 : props.falta - props.cobrado,
);
</script>

<template>
  <p v-if="avisoDeCobro" role="alert" class="rounded-lg bg-trigo-100 p-3 text-sm dark:bg-tierra-800">
    {{ avisoDeCobro }}
  </p>
  <TarjetaBase class="space-y-2">
    <ul class="divide-y divide-tierra-100 text-sm dark:divide-tierra-700">
      <li v-for="linea in venta.lineas" :key="linea.id" class="flex justify-between gap-2 py-1.5">
        <span class="min-w-0 break-words"
          >{{ formatearCantidadDeInventario(linea.cantidad) }} x {{ linea.descripcion }}</span
        >
      </li>
    </ul>
    <p class="flex justify-between font-semibold">
      <span>Total</span><span class="tabular-nums">{{ formatearMonto(venta.total) }}</span>
    </p>
  </TarjetaBase>
  <TarjetaBase v-if="lotes.length > 0" class="space-y-3">
    <h2 class="font-semibold">Lotes que se entregan</h2>
    <div v-for="{ lineaId, parte, aviso } in lotes" :key="lineaId" class="space-y-1">
      <LotesDeLaParte :parte="parte" @cambio="$emit('lotes', lineaId, $event)" />
      <p v-if="aviso" role="status" class="text-sm text-amber-800 dark:text-amber-300">{{ aviso }}</p>
    </div>
  </TarjetaBase>
  <TarjetaBase v-if="motivoPedido">
    <MotivoDeControl v-model:motivo="motivo" v-model:texto="motivoTexto" :es-pedido="false" />
  </TarjetaBase>
  <TarjetaBase class="space-y-3">
    <template v-if="seCobra">
      <h2 class="font-semibold">Falta por pagar: {{ enMonto(falta) }}</h2>
      <PagosDeLaVenta
        v-model="pagos"
        :medios="medios"
        :solo-efectivo="soloEfectivo"
        :tope="falta"
        :pagado="cobrado"
        :exacto="venta.condicion === 'contado'"
        @agregar="$emit('agregar', $event)"
      />
    </template>
    <p v-else class="text-sm">No se cobra nada al entregar.</p>
    <p v-if="quedaDebiendo > 0" role="status" class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800">
      El cliente quedará debiendo {{ enMonto(quedaDebiendo) }}.
    </p>
    <dl v-if="quedaDebiendo > 0 && credito" class="grid grid-cols-2 gap-x-3 text-sm">
      <dt>Debe hoy</dt>
      <dd class="text-right tabular-nums">{{ formatearMonto(credito.saldo) }}</dd>
      <dt>Límite</dt>
      <dd class="text-right tabular-nums">{{ credito.limite ? formatearMonto(credito.limite) : 'Sin límite' }}</dd>
      <template v-if="credito.disponible !== null">
        <dt>Disponible</dt>
        <dd class="text-right tabular-nums">{{ formatearMonto(credito.disponible) }}</dd>
      </template>
      <dt>A favor sin aplicar</dt>
      <dd class="text-right tabular-nums">{{ formatearMonto(credito.saldoAFavor) }}</dd>
    </dl>
  </TarjetaBase>
</template>
