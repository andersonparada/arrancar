<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { usarMotivo } from '../../composables/orden/usar-motivo';

/** Pide un texto antes de actuar (motivo o acuse), diciendo qué va a pasar. */
const props = defineProps<{ pantalla: ReturnType<typeof usarMotivo> }>();
const { pregunta, texto, error, enviando } = props.pantalla;
</script>

<template>
  <VentanaModal :abierta="pregunta !== null" :titulo="pregunta?.titulo ?? ''" @cerrar="pantalla.cerrar">
    <form v-if="pregunta" id="form-motivo" class="space-y-3" @submit.prevent="pantalla.confirmar">
      <p class="text-sm">{{ pregunta.explicacion }}</p>
      <CampoTexto
        v-model="texto"
        :etiqueta="pregunta.etiqueta"
        requerido
        multilinea
        :longitud-maxima="pregunta.maximo"
        :error="error ?? undefined"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="pantalla.cerrar">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="form-motivo"
        :variante="pregunta?.peligroso ? 'peligro' : 'primario'"
        :cargando="enviando"
      >
        {{ pregunta?.textoConfirmar }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
