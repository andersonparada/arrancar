<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { ResultadoDeLaPrueba } from '../composables/factura-de-prueba';

defineProps<{
  abierta: boolean;
  nombre: string;
  resultado: ResultadoDeLaPrueba | null;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ enviar: []; cerrar: [] }>();
const establecimiento = defineModel<number | ''>({ required: true });

const TONOS = {
  espera: 'text-tierra-700 dark:text-tierra-200',
  bien: 'font-medium text-campo-800 dark:text-campo-300',
  mal: 'font-medium text-red-700 dark:text-red-400',
};
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Enviar factura de prueba" @cerrar="emit('cerrar')">
    <form id="factura-de-prueba" class="flex flex-col gap-3" @submit.prevent="emit('enviar')">
      <p class="text-sm">
        Se envía por «{{ nombre }}» una factura de Q1.00 a consumidor final, al ambiente de pruebas del certificador. No
        entra a ningún libro ni tiene validez.
      </p>
      <CampoNumero
        v-model="establecimiento"
        etiqueta="Código de establecimiento en la SAT"
        :error="errores.codigoDeEstablecimiento"
        requerido
      />
      <p v-if="resultado" class="text-sm wrap-anywhere" :class="TONOS[resultado.tono]" role="status">
        {{ resultado.mensaje }}
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cerrar</BotonBase>
      <BotonBase tipo="submit" form="factura-de-prueba" :cargando="enviando">Enviar</BotonBase>
    </template>
  </VentanaModal>
</template>
