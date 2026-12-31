<script setup lang="ts">
import { ref, useId, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { AVISO_DEL_CIERRE, type CierreEscrito } from '../../composables/factura-electronica/rechazada';

/** El motivo y la constancia del cierre; la autorización se pide después, en su propia ventana. */
const props = defineProps<{ abierta: boolean; errores: Record<string, string> }>();
const emit = defineEmits<{ seguir: [cierre: CierreEscrito]; cerrar: [] }>();
const motivo = ref('');
const constancia = ref<File | null>(null);
const id = useId();
const elegir = (evento: Event) => (constancia.value = (evento.target as HTMLInputElement).files?.[0] ?? null);

watch(
  () => props.abierta,
  () => {
    motivo.value = '';
    constancia.value = null;
  },
);
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Cerrar sin factura válida" @cerrar="emit('cerrar')">
    <form
      id="formulario-de-cierre"
      class="space-y-4"
      novalidate
      @submit.prevent="emit('seguir', { motivo, constancia })"
    >
      <p class="text-sm font-medium" role="note">{{ AVISO_DEL_CIERRE }}</p>
      <CampoTexto
        v-model="motivo"
        etiqueta="Motivo"
        :error="errores.motivo"
        :longitud-maxima="300"
        contar
        multilinea
        requerido
      />
      <div>
        <label :for="id" class="text-sm">Constancia que sostiene el cierre (PDF o foto)</label>
        <input
          :id="id"
          type="file"
          accept=".pdf,image/*"
          class="mt-2 block w-full min-w-0 text-sm"
          :aria-invalid="!!errores.constancia"
          @change="elegir"
        />
        <p v-if="errores.constancia" class="mt-1 text-sm text-red-700 dark:text-red-400">{{ errores.constancia }}</p>
      </div>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="formulario-de-cierre">Pedir la autorización</BotonBase>
    </template>
  </VentanaModal>
</template>
