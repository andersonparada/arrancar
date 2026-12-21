<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  AVISO_DE_CIERRE_DE_PROTECCION,
  type EdicionDeCierreDeProteccion,
} from '../../composables/proteccion/edicion-de-acciones-de-proteccion';

/** Cerrar la protección en una fecha: la persona deja de estar protegida desde ese día. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeCierreDeProteccion>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Cerrar la protección" @cerrar="emit('cerrar')">
    <form id="form-cierre-proteccion" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-700 dark:text-tierra-200">
        Úselo cuando la protección termina antes de lo previsto, por ejemplo si el embarazo no llegó a parto.
      </p>
      <p class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="note">
        {{ AVISO_DE_CIERRE_DE_PROTECCION }}
      </p>
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Último día de la protección"
        tipo="date"
        requerido
        :error="errores.fecha"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-cierre-proteccion" :cargando="enviando">Cerrar la protección</BotonBase>
    </template>
  </VentanaModal>
</template>
