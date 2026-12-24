<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearCantidadDeInventario, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CreditoDelCliente } from '../../servicios/mostrador.api';
import { hayPagosPorRevisar, type MedioParaCobrar, type PagoEnEdicion } from '../../composables/edicion-de-cobro';
import type { LineaConLote } from '../../composables/ventas/edicion-de-entrega';
import type { MotivoDeControl as Motivo, Venta } from '../../servicios/ventas.api';
import MotivoDeControl from './MotivoDeControl.vue';
import PagosDeLaVenta from './PagosDeLaVenta.vue';

/** Lo que se va a entregar, los lotes, lo que se cobra y lo que quedará debiendo. */
const props = defineProps<{
  venta: Venta;
  lineas: LineaConLote[];
  medios: MedioParaCobrar[];
  seCobra: boolean;
  /** Por qué no se puede cobrar aquí, si es el caso. */
  avisoDeCobro: string | null;
  falta: number;
  cobrado: number;
  motivoPedido: boolean;
  credito: CreditoDelCliente | null;
}>();
const pagos = defineModel<PagoEnEdicion[]>('pagos', { required: true });
const elegidos = defineModel<Record<string, string>>('elegidos', { required: true });
const motivo = defineModel<Motivo | null>('motivo', { required: true });
const motivoTexto = defineModel<string>('motivoTexto', { required: true });
defineEmits<{ agregar: [monto: number] }>();

const enMonto = (centavos: number) => formatearMonto(centavosATexto(centavos));
const porRevisar = computed(() => props.seCobra && hayPagosPorRevisar(pagos.value, props.medios));
const quedaDebiendo = computed(() =>
  props.venta.condicion === 'contado' || porRevisar.value ? 0 : props.falta - props.cobrado,
);
const vence = (fecha: string | null, vencido: boolean) =>
  fecha ? ` · ${vencido ? 'Vencido el' : 'vence'} ${formatearFecha(fecha)}` : '';
const opcionesDe = (linea: LineaConLote) =>
  linea.lotes.map((lote) => ({
    valor: lote.id,
    texto: `${lote.codigo}${vence(lote.fechaDeVencimiento, lote.vencido)}`,
  }));
const elegir = (lineaId: string, loteId: string | null | undefined): void =>
  void (elegidos.value = { ...elegidos.value, [lineaId]: loteId ?? '' });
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
  <TarjetaBase v-if="lineas.length > 0" class="space-y-3">
    <h2 class="font-semibold">Lotes que se entregan</h2>
    <CampoSelector
      v-for="linea in lineas"
      :key="linea.lineaId"
      :model-value="elegidos[linea.lineaId] ?? null"
      :etiqueta="linea.descripcion"
      :opciones="opcionesDe(linea)"
      :error="linea.lotes.length === 0 ? 'No hay un lote vigente en la bodega: revise sus existencias.' : undefined"
      requerido
      @update:model-value="elegir(linea.lineaId, $event)"
    />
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
