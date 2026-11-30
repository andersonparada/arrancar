<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  pagosPedidos,
  pagoVacio,
  problemaDelCobro,
  restantePorCobrar,
  type MedioParaCobrar,
  type PagoEnEdicion,
} from '../composables/edicion-de-cobro';
import { MOTIVOS_DE_CONTROL } from '../composables/reglas-del-mostrador';
import type { DatosDelCobro } from '../composables/usar-cobro';
import type { MotivoDeControl } from '../servicios/ventas.api';
import FilaDePago from './FilaDePago.vue';

/**
 * Cómo se cobra: por omisión un solo pago en efectivo por el total, para cobrar con un toque. «Agregar otro medio» reparte
 * la venta (mixto). El motivo de control aparece solo cuando el servidor lo exige a esta empresa.
 */
const props = defineProps<{
  abierta: boolean;
  totalEnCentavos: number;
  medios: MedioParaCobrar[];
  motivoPedido: boolean;
  cobrando: boolean;
}>();
const emit = defineEmits<{ cobrar: [datos: DatosDelCobro]; cerrar: [] }>();

const pagos = ref<PagoEnEdicion[]>([]);
const motivo = ref<MotivoDeControl | null>(null);
const motivoTexto = ref('');
let siguiente = 1;

const efectivo = computed(() => props.medios.find((medio) => medio.esEfectivo) ?? props.medios[0] ?? null);
const restante = computed(() => restantePorCobrar(props.totalEnCentavos, pagos.value));
const problema = computed(() => problemaDelCobro(pagos.value, props.medios) ?? problemaDelMotivo());
const enMonto = (centavos: number) => formatearMonto(centavosATexto(Math.abs(centavos)));
const opcionesDeMotivo = MOTIVOS_DE_CONTROL.map(({ valor, texto }) => ({ valor, texto }));

function problemaDelMotivo(): string | null {
  if (!props.motivoPedido) return null;
  if (!motivo.value) return 'Elija el motivo por el que esta venta es de control.';
  return motivo.value === 'otro' && !motivoTexto.value.trim() ? 'Escriba el detalle del motivo.' : null;
}

function agregarOtroMedio(): void {
  const otro = props.medios.find((medio) => medio.id !== pagos.value.at(-1)?.medioId) ?? efectivo.value;
  pagos.value = [...pagos.value, pagoVacio(siguiente++, otro?.id ?? null, Math.max(restante.value, 0))];
}

watch(
  () => props.abierta,
  (abierta) => {
    if (!abierta) return;
    pagos.value = [pagoVacio(siguiente++, efectivo.value?.id ?? null, props.totalEnCentavos)];
    motivo.value = null;
    motivoTexto.value = '';
  },
);

const cobrar = () =>
  emit('cobrar', {
    pagos: pagosPedidos(pagos.value, props.medios),
    motivo: motivo.value,
    motivoTexto: motivoTexto.value,
  });
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Cobrar" @cerrar="emit('cerrar')">
    <form id="formulario-de-cobro" class="space-y-4" @submit.prevent="cobrar">
      <p class="text-3xl font-bold tabular-nums" aria-live="polite">{{ enMonto(totalEnCentavos) }}</p>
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
        :deshabilitado="restante <= 0"
        @click="agregarOtroMedio"
      >
        Agregar otro medio (pago mixto)
      </BotonBase>
      <p v-if="restante !== 0" role="status" class="text-sm font-medium text-red-700 dark:text-red-400">
        {{
          restante > 0
            ? `Faltan ${enMonto(restante)} por cubrir.`
            : `Se pasa por ${enMonto(restante)}: ajuste los montos.`
        }}
      </p>
      <template v-if="motivoPedido">
        <CampoSelector v-model="motivo" etiqueta="Motivo de control" :opciones="opcionesDeMotivo" requerido />
        <CampoTexto
          v-if="motivo === 'otro'"
          v-model="motivoTexto"
          etiqueta="Detalle del motivo"
          :longitud-maxima="200"
          requerido
        />
      </template>
      <p v-if="problema" role="alert" class="text-sm text-red-700 dark:text-red-400">{{ problema }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Volver a la venta</BotonBase>
      <BotonBase
        tipo="submit"
        form="formulario-de-cobro"
        :cargando="cobrando"
        :deshabilitado="restante !== 0 || !!problema"
      >
        Cobrar {{ enMonto(totalEnCentavos) }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
