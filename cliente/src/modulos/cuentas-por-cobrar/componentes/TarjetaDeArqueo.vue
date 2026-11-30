<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Arqueo } from '../servicios/tipos-de-caja';

/** Un arqueo del turno: lo contado y, si la persona puede verlo, lo esperado y la diferencia. */
const props = defineProps<{ arqueo: Arqueo; puedeAnular: boolean }>();
const emit = defineEmits<{ anular: [] }>();

const anulado = computed(() => props.arqueo.estado === 'anulada');
const diferenciaTexto = computed(() => {
  const { diferencia } = props.arqueo;
  if (diferencia === null) return 'Oculta (arqueo ciego)';
  if (Number(diferencia) === 0) return 'Cuadra';
  return `${Number(diferencia) < 0 ? 'Faltante' : 'Sobrante'} de ${formatearMonto(Math.abs(Number(diferencia)))}`;
});
const detalles = computed(() =>
  [
    { etiqueta: 'Contado', valor: formatearMonto(props.arqueo.efectivoContado) },
    {
      etiqueta: 'Esperado',
      valor: props.arqueo.efectivoEsperado ? formatearMonto(props.arqueo.efectivoEsperado) : null,
    },
    { etiqueta: 'Diferencia', valor: diferenciaTexto.value },
    {
      etiqueta: 'Cheques contados',
      valor: Number(props.arqueo.chequesContados) ? formatearMonto(props.arqueo.chequesContados) : null,
    },
    { etiqueta: 'Hecho por', valor: props.arqueo.arqueadoPor },
  ].filter((detalle) => detalle.valor),
);
</script>

<template>
  <TarjetaBase class="space-y-2" :class="anulado ? 'opacity-70' : ''">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h3 class="font-semibold">{{ arqueo.clase === 'de_cierre' ? 'Arqueo de cierre' : 'Arqueo parcial' }}</h3>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ formatearFechaHora(arqueo.realizadoEn) }}</p>
      </div>
      <InsigniaBase v-if="anulado" tono="rojo">Anulado</InsigniaBase>
    </div>
    <dl class="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-4">
      <div v-for="detalle in detalles" :key="detalle.etiqueta" class="min-w-0">
        <dt class="text-xs text-tierra-500">{{ detalle.etiqueta }}</dt>
        <dd class="break-words">{{ detalle.valor }}</dd>
      </div>
    </dl>
    <p v-if="arqueo.motivoDeDiferencia" class="text-sm text-tierra-600 dark:text-tierra-300">
      Motivo de la diferencia: {{ arqueo.motivoDeDiferencia }}
    </p>
    <p v-if="arqueo.motivoDeAnulacion" class="text-sm text-tierra-600 dark:text-tierra-300">
      Motivo de la anulación: {{ arqueo.motivoDeAnulacion }}
    </p>
    <BotonBase v-if="puedeAnular && !anulado" variante="secundario" pequeno @click="emit('anular')">
      Anular arqueo
    </BotonBase>
  </TarjetaBase>
</template>
