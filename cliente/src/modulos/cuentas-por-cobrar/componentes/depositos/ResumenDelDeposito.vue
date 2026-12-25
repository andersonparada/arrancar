<script setup lang="ts">
import { computed } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CuentasDelDeposito } from '../../composables/depositos/cuentas-del-deposito';
import type { EdicionDeDeposito } from '../../composables/depositos/edicion-de-deposito';

/** Qué pasa con lo que no se deposita, lo que no va de los recibos y la diferencia con su motivo. */
const props = defineProps<{
  calculo: CuentasDelDeposito;
  errores: Record<string, string>;
  hayRecibosSinMarcar: boolean;
  /** Al corregir un depósito lo que no va se dice de otra forma. */
  alCorregir?: boolean;
}>();
const edicion = defineModel<EdicionDeDeposito>({ required: true });

const enQuetzales = (centavos: number) => formatearMonto(centavosATexto(Math.abs(centavos)));
const depositado = computed(() => Math.max(0, props.calculo.depositadoCentavos ?? 0));
const noVa = computed(() => {
  const { noVaCentavos } = props.calculo;
  if (noVaCentavos === 0) return null;
  return props.alCorregir
    ? `No va en este depósito: ${enQuetzales(noVaCentavos)}.`
    : `Se depositan ${enQuetzales(depositado.value)}. De los recibos marcados no van ${enQuetzales(noVaCentavos)}: ` +
        'ya se usaron o siguen guardados.';
});
const diferencia = computed(() => {
  const dif = props.calculo.diferenciaCentavos;
  if (dif === 0) return null;
  return dif < 0
    ? `Faltan ${enQuetzales(dif)}. Se anota como pérdida.`
    : `Sobran ${enQuetzales(dif)} frente a lo cobrado.`;
});
const revisarRecibos = computed(() => props.calculo.diferenciaCentavos > 0 && props.hayRecibosSinMarcar);
const OPCIONES = [
  { valor: 'sigue_guardado', texto: 'El resto sigue guardado' },
  { valor: 'falta', texto: 'Falta dinero' },
] as const;
const OPCIONES_DE_EXCESO = [
  { valor: 'recibos_completos', texto: 'Son los recibos completos' },
  { valor: 'sobra', texto: 'Sobra dinero' },
] as const;
</script>

<template>
  <div class="space-y-2">
    <fieldset v-if="calculo.preguntaPorElResto" class="space-y-1">
      <legend class="text-sm font-semibold">Deposita menos del total. ¿Qué pasa con el resto?</legend>
      <label v-for="opcion in OPCIONES" :key="opcion.valor" class="flex items-center gap-2 py-1 text-sm">
        <input v-model="edicion.eleccionDelResto" type="radio" class="size-5 accent-campo-700" :value="opcion.valor" />
        {{ opcion.texto }}
      </label>
    </fieldset>
    <fieldset v-if="calculo.preguntaPorElExceso" class="space-y-1">
      <legend class="text-sm font-semibold">Deposita más de lo que queda de esos recibos. ¿Qué es lo de más?</legend>
      <label v-for="opcion in OPCIONES_DE_EXCESO" :key="opcion.valor" class="flex items-center gap-2 py-1 text-sm">
        <input v-model="edicion.eleccionDelExceso" type="radio" class="size-5 accent-campo-700" :value="opcion.valor" />
        {{ opcion.texto }}
      </label>
    </fieldset>
    <p v-if="noVa" class="text-sm" role="status">{{ noVa }}</p>
    <div v-if="diferencia" class="space-y-2" role="alert">
      <p class="text-sm font-semibold text-red-700 dark:text-red-400">{{ diferencia }}</p>
      <p v-if="revisarRecibos" class="text-sm font-semibold">Quedan recibos sin marcar: revise si le falta alguno.</p>
      <CampoTexto
        v-model="edicion.motivoDeDiferencia"
        etiqueta="Motivo de la diferencia"
        multilinea
        requerido
        :longitud-maxima="300"
        ayuda="Queda registrado en la auditoría."
        :error="errores.motivoDeDiferencia"
      />
    </div>
  </div>
</template>
