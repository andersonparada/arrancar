<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { TEXTOS_DE_DETENCION } from '../composables/edicion-de-conexion';
import type { CausaDeDetencion } from '../servicios/conexiones.api';

defineProps<{
  abierta: boolean;
  nombre: string;
  causa: CausaDeDetencion | null;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ reanudar: []; cerrar: [] }>();
const motivo = defineModel<string | null>({ required: true });
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Reanudar la conexión" @cerrar="emit('cerrar')">
    <form id="reanudacion" class="flex flex-col gap-3" @submit.prevent="emit('reanudar')">
      <p v-if="causa" class="text-sm">{{ TEXTOS_DE_DETENCION[causa] }}</p>
      <p class="text-sm">
        Al reanudar, lo pendiente de «{{ nombre }}» vuelve a salir. Si la causa sigue, se detiene otra vez.
      </p>
      <CampoTexto
        v-model="motivo"
        etiqueta="¿Qué se corrigió?"
        :error="errores.motivo"
        :longitud-maxima="300"
        requerido
        multilinea
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="reanudacion" :cargando="enviando">Reanudar</BotonBase>
    </template>
  </VentanaModal>
</template>
