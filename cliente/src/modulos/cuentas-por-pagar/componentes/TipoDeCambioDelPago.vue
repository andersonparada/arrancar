<script setup lang="ts">
import TipoDeCambioDeLaOperacion from '@/modulos/core/componentes/TipoDeCambioDeLaOperacion.vue';
import type { CasoDeMoneda } from '../composables/pagos/moneda-del-pago';

/**
 * El tipo de cambio del pago. Con la misma moneda lo fija Bancos y se muestra de solo lectura; si la deuda y la cuenta son de
 * monedas distintas (una es el quetzal), el operador escribe el tipo acordado, con el del día como referencia. En ambos
 * casos se muestra el tipo vigente y, si falta la publicación del día, la casilla para confirmar el tipo anterior
 * (sin ella el servidor no deja pagar).
 */
defineProps<{
  caso: CasoDeMoneda | null;
  /** La moneda extranjera que interviene. */
  moneda: string | null;
  fecha: string;
  error?: string;
  equivalente?: string | null;
}>();
const tipo = defineModel<string>('tipo', { default: '' });
const confirmar = defineModel<boolean>('confirmarTipoAnterior', { default: false });
</script>

<template>
  <div v-if="caso && moneda" class="space-y-2">
    <TipoDeCambioDeLaOperacion
      v-model:tipo="tipo"
      v-model:confirmar-tipo-anterior="confirmar"
      :moneda="moneda"
      :fecha="fecha"
      :acordado="caso !== 'misma'"
      :error="error"
    />
    <p v-if="equivalente" class="text-sm font-medium" aria-live="polite">Equivale a {{ equivalente }}</p>
  </div>
  <p v-else-if="moneda" class="text-sm text-tierra-600 dark:text-tierra-300" role="note">
    Escoja una cuenta para ver cómo se paga en {{ moneda }}.
  </p>
</template>
