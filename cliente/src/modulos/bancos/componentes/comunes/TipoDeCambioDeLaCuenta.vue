<script setup lang="ts">
import { computed, ref } from 'vue';
import TipoDeCambioDeLaOperacion from '@/modulos/core/componentes/TipoDeCambioDeLaOperacion.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { TipoVigenteDeLaOperacion } from '@/modulos/core/utilidades/tipo-de-la-operacion';
import { equivalenteEnQuetzales, monedaDeLaCuenta } from '../../composables/comunes/moneda-de-la-cuenta';

/**
 * El tipo de cambio de una operación sobre una cuenta en moneda extranjera: el de la fecha, con el aviso y la
 * confirmación si es de un día anterior, y lo que equivale el monto en quetzales. No aparece en cuentas en quetzales.
 */
const props = defineProps<{
  /** Las cuentas para elegir, con su moneda (`usarReferenciasDeCuenta`); sin ellas, se usa `moneda`. */
  cuentas?: OpcionDeRegistro[];
  cuentaId?: string | null;
  /** La moneda cuando ya se sabe (la ficha de una cuenta); tiene prioridad sobre `cuentas`. */
  moneda?: string;
  fecha: string;
  /** Lo que se escribió en la moneda de la cuenta; sin él no se muestra el equivalente. */
  monto?: string | number;
}>();
const emit = defineEmits<{ resuelto: [tipo: TipoVigenteDeLaOperacion | null] }>();
const confirmar = defineModel<boolean>('confirmarTipoAnterior', { default: false });

const monedaElegida = computed(() => props.moneda ?? monedaDeLaCuenta(props.cuentas ?? [], props.cuentaId ?? null));
const tipo = ref<TipoVigenteDeLaOperacion | null>(null);
const equivalente = computed(() =>
  props.monto === undefined ? null : equivalenteEnQuetzales(props.monto, tipo.value?.referencia ?? null),
);

function alResolver(nuevo: TipoVigenteDeLaOperacion | null): void {
  tipo.value = nuevo;
  emit('resuelto', nuevo);
}
</script>

<template>
  <div v-if="monedaElegida !== MONEDA_BASE" class="space-y-1">
    <TipoDeCambioDeLaOperacion
      v-model:confirmar-tipo-anterior="confirmar"
      :moneda="monedaElegida"
      :fecha="fecha"
      @resuelto="alResolver"
    />
    <p v-if="equivalente" class="text-sm text-tierra-600 dark:text-tierra-300" aria-live="polite">
      Equivale a aproximadamente <strong>{{ formatearMonto(equivalente) }}</strong> al tipo de cambio de la fecha.
    </p>
  </div>
</template>
