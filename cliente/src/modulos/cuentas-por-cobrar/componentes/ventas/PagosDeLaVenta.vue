<script setup lang="ts">
import { computed } from 'vue';
import { Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { hayPagosPorRevisar, type MedioParaCobrar, type PagoEnEdicion } from '../../composables/edicion-de-cobro';
import FilaDePago from '../FilaDePago.vue';

/**
 * Las filas de pago, con «otro medio» para repartir. `tope` es lo más que se puede pagar; `exacto` obliga a cubrirlo y
 * avisa lo que falta.
 */
const props = defineProps<{
  medios: MedioParaCobrar[];
  tope: number;
  pagado: number;
  exacto: boolean;
  /** Con Bancos y venta directa: se dice por qué solo sale efectivo. */
  soloEfectivo?: boolean;
}>();
const pagos = defineModel<PagoEnEdicion[]>({ required: true });
const emit = defineEmits<{ agregar: [monto: number] }>();
const restante = computed(() => props.tope - props.pagado);
const porRevisar = computed(() => hayPagosPorRevisar(pagos.value, props.medios));
const enMonto = (centavos: number) => formatearMonto(centavosATexto(Math.abs(centavos)));
</script>

<template>
  <div class="space-y-3">
    <p v-if="soloEfectivo" role="note" class="text-sm text-tierra-600 dark:text-tierra-300">
      Aquí solo se anota efectivo. Lo pagado por transferencia o depósito se vende al crédito y se cobra en «Cobrar».
    </p>
    <FilaDePago
      v-for="(pago, indice) in pagos"
      :key="pago.clave"
      v-model="pagos[indice]!"
      :medios="medios"
      :puede-quitar="pagos.length > 1"
      @quitar="pagos.splice(indice, 1)"
    />
    <BotonBase
      variante="secundario"
      class="w-full"
      :icono="Plus"
      :deshabilitado="porRevisar || restante <= 0"
      @click="emit('agregar', restante)"
    >
      Agregar otro medio
    </BotonBase>
    <p v-if="porRevisar" role="status" class="text-sm font-medium text-red-700 dark:text-red-400">
      Hay cifras por revisar: no se calcula lo que falta.
    </p>
    <p v-else-if="exacto && restante !== 0" role="status" class="text-sm font-medium text-red-700 dark:text-red-400">
      {{
        restante > 0
          ? `Faltan ${enMonto(restante)} por cubrir.`
          : `Se pasa por ${enMonto(restante)}: ajuste los montos.`
      }}
    </p>
  </div>
</template>
