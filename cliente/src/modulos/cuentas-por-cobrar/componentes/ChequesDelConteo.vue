<script setup lang="ts">
import { Plus, Trash2 } from 'lucide-vue-next';
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { ChequeContado } from '../composables/edicion-de-arqueo';

/** Los cheques que hay en la caja, uno por uno: número, banco y monto. */
defineProps<{ error?: string }>();
const cheques = defineModel<ChequeContado[]>({ required: true });

const agregar = (): void => {
  cheques.value.push({ numero: '', banco: '', monto: '' });
};
const quitar = (posicion: number): void => {
  cheques.value.splice(posicion, 1);
};
</script>

<template>
  <section aria-labelledby="titulo-de-cheques" class="space-y-3">
    <h3 id="titulo-de-cheques" class="font-semibold">Cheques</h3>
    <p v-if="!cheques.length" class="text-sm text-tierra-600 dark:text-tierra-300">
      Si hay cheques en la caja, agréguelos uno por uno. Si no hay, siga adelante.
    </p>
    <p v-if="error" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
    <div
      v-for="(cheque, posicion) in cheques"
      :key="posicion"
      class="grid grid-cols-1 gap-3 rounded-xl border border-tierra-200 p-3 sm:grid-cols-[1fr_1fr_8rem_auto] sm:items-start dark:border-tierra-700"
    >
      <CampoTexto v-model="cheque.numero" :etiqueta="`Número del cheque ${posicion + 1}`" :longitud-maxima="30" />
      <CampoTexto v-model="cheque.banco" :etiqueta="`Banco del cheque ${posicion + 1}`" :longitud-maxima="60" />
      <CampoTexto
        v-model="cheque.monto"
        :etiqueta="`Monto del cheque ${posicion + 1}`"
        modo-de-entrada="decimal"
        :revisar="errorDeMonto"
      />
      <BotonBase variante="fantasma" class="sm:mt-6.5" :icono="Trash2" @click="quitar(posicion)">Quitar</BotonBase>
    </div>
    <BotonBase variante="secundario" :icono="Plus" @click="agregar">Agregar un cheque</BotonBase>
  </section>
</template>
