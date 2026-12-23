<script setup lang="ts">
import { onMounted, ref } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDePago } from '../../composables/pagos-en-caja/edicion-de-pago';
import type { MedioParaCobrar } from '../../servicios/tipos-de-pagos-en-caja';

/** Cuánto entregó el cliente y con qué. */
defineProps<{ medios: MedioParaCobrar[]; medio: MedioParaCobrar | null; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDePago>({ required: true });
const raiz = ref<HTMLElement | null>(null);
onMounted(() => raiz.value?.querySelector('input')?.focus());
const escribirMonto = (valor: string | number | null | undefined): void => {
  edicion.value.monto = String(valor ?? '');
};
</script>

<template>
  <div ref="raiz" class="space-y-4">
    <div class="sm:max-w-64">
      <CampoTexto
        :model-value="edicion.monto"
        etiqueta="Dinero recibido"
        tipo="number"
        paso="0.01"
        modo-de-entrada="decimal"
        ayuda="Vacío: es lo mismo que sume lo que marque abajo."
        :error="errores.monto"
        @update:model-value="escribirMonto"
      />
    </div>
    <fieldset>
      <legend class="text-sm font-medium text-tierra-700 dark:text-tierra-200">Con qué le pagan</legend>
      <div class="mt-1.5 flex flex-wrap gap-2">
        <label
          v-for="opcion in medios"
          :key="opcion.id"
          class="cursor-pointer rounded-lg px-4 py-2.5 text-sm font-medium ring-1 ring-tierra-200 has-checked:bg-campo-700 has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-campo-500 dark:ring-tierra-700"
        >
          <input v-model="edicion.medioId" type="radio" name="medio-del-pago" :value="opcion.id" class="sr-only" />
          {{ opcion.nombre }}
        </label>
      </div>
      <p v-if="errores.medioId" class="mt-1 text-sm text-red-700 dark:text-red-400">{{ errores.medioId }}</p>
    </fieldset>
    <div v-if="medio && medio.medio !== 'efectivo'" class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.referencia"
        :etiqueta="medio.medio === 'cheque' ? 'Número del cheque' : 'Número de boleta o referencia'"
        :requerido="medio.pideReferencia || medio.medio === 'cheque'"
        :longitud-maxima="60"
        :error="errores.referencia"
        sin-correccion
      />
      <CampoTexto
        v-if="medio.medio === 'cheque'"
        v-model="edicion.bancoDelCheque"
        etiqueta="Banco del cheque"
        requerido
        :longitud-maxima="60"
        :error="errores.bancoDelCheque"
      />
    </div>
  </div>
</template>
