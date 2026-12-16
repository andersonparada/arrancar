<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  OPCIONES_DE_FALTANTE,
  queFaltaDelFaltante,
  type EdicionDeFaltante,
} from '../../composables/conteos/edicion-de-faltante';
import { formatearFecha } from '@/modulos/core/utilidades/formato';

/** Dar de baja un animal que faltó: dice qué va a pasar y pide cómo se perdió. */
defineProps<{ abierta: boolean; rotulo: string; fecha: string; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeFaltante>({ required: true });
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Dar de baja un animal que faltó" @cerrar="emit('cerrar')">
    <form id="form-faltante" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        <strong>{{ rotulo }}</strong> saldrá del hato con fecha {{ formatearFecha(fecha) }}, la del conteo. Queda en la
        auditoría con su nombre.
      </p>
      <CampoSelector
        v-model="edicion.tipo"
        etiqueta="Qué pasó"
        :opciones="OPCIONES_DE_FALTANTE"
        requerido
        :error="errores.tipo"
      />
      <CampoTexto
        v-model="edicion.detalle"
        etiqueta="Detalle"
        multilinea
        :longitud-maxima="300"
        ayuda="Si lo deja vacío se anota «Faltante en el conteo del día»."
        :error="errores.detalleDeCausa"
      />
      <CampoTexto v-model="edicion.observaciones" etiqueta="Observaciones" multilinea :error="errores.observaciones" />
      <p v-if="queFaltaDelFaltante(edicion)" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
        {{ queFaltaDelFaltante(edicion) }}
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="form-faltante"
        variante="peligro"
        :cargando="enviando"
        :deshabilitado="!!queFaltaDelFaltante(edicion)"
      >
        Dar de baja
      </BotonBase>
    </template>
  </VentanaModal>
</template>
