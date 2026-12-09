<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearTipoDeCambio } from '@/modulos/core/utilidades/formato';
import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';
import { diferenciaConLaReferencia } from '@/modulos/core/utilidades/tipo-de-la-operacion';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { TipoVigenteDeLaOperacion } from '@/modulos/core/utilidades/tipo-de-la-operacion';
import { monedaDeLaCuenta } from '../../composables/comunes/moneda-de-la-cuenta';
import {
  cruzaMonedas,
  monedaExtranjeraUnica,
  tipoRealDeducido,
} from '../../composables/transferencias/conversion-de-transferencia';
import {
  alDejarDeCruzar,
  type EdicionDeTransferencia,
} from '../../composables/transferencias/edicion-de-transferencia';
import TipoDeCambioDeLaCuenta from '../comunes/TipoDeCambioDeLaCuenta.vue';

/**
 * Los montos de una transferencia. Entre cuentas de la misma moneda, un solo monto; entre monedas distintas, «Sale»
 * (en la moneda de origen) y «Entra» (en la de destino), con el tipo de referencia de cada pata extranjera y el tipo
 * real que sale de lo escrito, comparado con la referencia. Si se aleja demasiado, el servidor pide confirmarlo.
 */
const props = defineProps<{ cuentas: OpcionDeRegistro[]; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeTransferencia>({ required: true });

const origen = computed(() => monedaDeLaCuenta(props.cuentas, edicion.value.cuentaOrigenId));
const destino = computed(() => monedaDeLaCuenta(props.cuentas, edicion.value.cuentaDestinoId));
const cruza = computed(() => cruzaMonedas(origen.value, destino.value));
const referencia = ref<string | null>(null);
watch(cruza, (ahora) => {
  if (!ahora) alDejarDeCruzar(edicion.value, origen.value);
});

const tipoReal = computed(() =>
  tipoRealDeducido(
    { moneda: origen.value, monto: edicion.value.monto },
    { moneda: destino.value, monto: edicion.value.montoDestino },
  ),
);
const diferencia = computed(() =>
  tipoReal.value ? diferenciaConLaReferencia(tipoReal.value, referencia.value) : null,
);
const extranjera = computed(() => monedaExtranjeraUnica(origen.value, destino.value));

function alResolver(tipo: TipoVigenteDeLaOperacion | null): void {
  referencia.value = tipo?.referencia ?? null;
}
const etiquetaDe = (rotulo: string, moneda: string): string =>
  moneda === MONEDA_BASE ? rotulo : `${rotulo} en ${moneda}`;
</script>

<template>
  <div class="space-y-4">
    <CampoTexto
      v-model="edicion.monto"
      :etiqueta="cruza ? etiquetaDe('Sale de la cuenta de origen', origen) : etiquetaDe('Monto', origen)"
      tipo="number"
      paso="any"
      requerido
      :error="errores.monto"
    />
    <CampoTexto
      v-if="cruza"
      v-model="edicion.montoDestino"
      :etiqueta="etiquetaDe('Entra a la cuenta de destino', destino)"
      tipo="number"
      paso="any"
      requerido
      ayuda="Lo que el banco acreditó realmente, en la moneda de la cuenta de destino."
      :error="errores.montoDestino"
    />
    <!-- También entre cuentas de la misma moneda extranjera: el servidor usa el tipo del día y puede pedir confirmarlo. -->
    <TipoDeCambioDeLaCuenta
      v-model:confirmar-tipo-anterior="edicion.confirmarTipoAnterior"
      :cuentas="cuentas"
      :cuenta-id="edicion.cuentaOrigenId"
      :fecha="edicion.fecha"
      :monto="edicion.monto"
      @resuelto="alResolver"
    />
    <template v-if="cruza">
      <TipoDeCambioDeLaCuenta
        v-model:confirmar-tipo-anterior="edicion.confirmarTipoAnterior"
        :cuentas="cuentas"
        :cuenta-id="edicion.cuentaDestinoId"
        :fecha="edicion.fecha"
        :monto="edicion.montoDestino"
        @resuelto="alResolver"
      />
      <p v-if="tipoReal && extranjera" class="text-sm" aria-live="polite" data-prueba="tipo-real">
        Tipo real de la operación: <strong>Q {{ formatearTipoDeCambio(tipoReal) }}</strong> por {{ extranjera }}.
        <template v-if="diferencia"
          >Diferencia con la referencia del día: <strong>{{ diferencia }}</strong
          >.</template
        >
        <span v-if="diferencia" class="block text-xs text-tierra-500">
          Si se aleja demasiado de la referencia, se le pedirá confirmar antes de guardar: revise los montos.
        </span>
      </p>
      <p v-else-if="cruza && !extranjera" class="text-xs text-tierra-500">
        Entre dos monedas extranjeras cada pata va a su tipo de referencia y la diferencia queda como diferencial
        cambiario.
      </p>
    </template>
  </div>
</template>
