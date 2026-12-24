<script setup lang="ts">
import { errorDeUnidades } from '@/modulos/core/utilidades/cifra-escrita';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { DENOMINACIONES, unidadesDe } from '../composables/edicion-de-arqueo';

/** El conteo del efectivo: una casilla por billete o moneda, con lo que suma cada una. */
defineProps<{ error?: string }>();
const cantidades = defineModel<Record<string, string | number | null>>({ required: true });

/** Lo que suma la casilla; con algo mal escrito no se dice «Suman Q 0.00»: el error va bajo ella al salir. */
function ayudaDe(denominacion: string): string | undefined {
  const unidades = unidadesDe(cantidades.value[denominacion]);
  if (unidades === null) return undefined;
  return `Suman ${formatearMonto(centavosATexto((aCentavos(denominacion) ?? 0) * unidades))}`;
}
</script>

<template>
  <section aria-labelledby="titulo-del-conteo" class="space-y-3">
    <h3 id="titulo-del-conteo" class="font-semibold">Efectivo</h3>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Escriba cuántos billetes o monedas hay de cada valor. Lo que deje vacío cuenta como cero.
    </p>
    <p v-if="error" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <CampoNumero
        v-for="denominacion in DENOMINACIONES"
        :key="denominacion"
        v-model="cantidades[denominacion]"
        :etiqueta="formatearMonto(denominacion)"
        modo-de-entrada="numeric"
        :revisar="errorDeUnidades"
        :ayuda="ayudaDe(denominacion)"
      />
    </div>
  </section>
</template>
