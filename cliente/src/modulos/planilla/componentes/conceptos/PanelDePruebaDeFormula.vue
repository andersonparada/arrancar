<script setup lang="ts">
import { FlaskConical } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { errorDeDatoDeEjemplo, type CampoDePrueba } from '../../composables/conceptos/edicion-de-formula';
import type { ResultadoDePruebaDeFormula } from '../../servicios/conceptos.api';

/** La prueba de la fórmula con datos de ejemplo: pide los datos que la fórmula usa y muestra el resultado. */
defineProps<{
  campos: CampoDePrueba[];
  resultado: ResultadoDePruebaDeFormula | null;
  error: string | null;
  probando: boolean;
}>();
const valores = defineModel<Record<string, string>>({ required: true });
const emit = defineEmits<{ probar: [] }>();
</script>

<template>
  <section
    class="space-y-3 rounded-xl bg-tierra-50 p-3 ring-1 ring-tierra-200 dark:bg-tierra-900/40 dark:ring-tierra-700"
    aria-label="Probar la fórmula"
    @keydown.enter.prevent="emit('probar')"
  >
    <div class="flex flex-wrap items-center gap-3">
      <BotonBase variante="secundario" :icono="FlaskConical" :cargando="probando" @click="emit('probar')">
        Probar fórmula
      </BotonBase>
      <p class="text-xs text-tierra-600 dark:text-tierra-300">
        Se prueba con números de ejemplo, nunca con los de un trabajador real.
      </p>
    </div>

    <p v-if="error" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>

    <div v-if="campos.length" class="grid gap-3 sm:grid-cols-2">
      <CampoTexto
        v-for="campo in campos"
        :key="campo.nombre"
        v-model="valores[campo.nombre]"
        :etiqueta="campo.etiqueta"
        :ayuda="campo.ayuda"
        :error="errorDeDatoDeEjemplo(valores[campo.nombre] ?? '') ?? undefined"
        modo-de-entrada="decimal"
        sin-correccion
        placeholder="Número de ejemplo"
      />
    </div>

    <div aria-live="polite">
      <p v-if="resultado?.resultado != null" class="text-base font-semibold">
        Resultado: {{ formatearMonto(resultado.resultado) }}
      </p>
      <p v-else-if="resultado" class="text-sm text-tierra-700 dark:text-tierra-200">
        Escriba un número de ejemplo en cada dato de arriba y pruebe de nuevo.
      </p>
      <p v-if="resultado?.usaAfiliacion" class="mt-1 text-xs text-tierra-600 dark:text-tierra-300">
        Esta fórmula usa «afiliado_igss»: puede pagar distinto a quien no está afiliado al IGSS. Pruebe con 1 y con 0.
      </p>
    </div>
  </section>
</template>
