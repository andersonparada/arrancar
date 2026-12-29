<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { AVISO_DE_ENCENDIDO } from '../../composables/intereses/edicion-de-intereses';
import type { usarEncendidoDeIntereses } from '../../composables/intereses/usar-encendido-de-intereses';

/** Encender pide aceptar el aviso y el motivo; apagar, solo el motivo. Los dos quedan en la auditoría. */
defineProps<{ encendido: ReturnType<typeof usarEncendidoDeIntereses> }>();
const edicion = defineModel<{ motivo: string; aceptaElAviso: boolean }>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="encendido.abierta"
    :titulo="encendido.encendido ? 'Apagar el interés por mora' : 'Encender el interés por mora'"
    @cerrar="encendido.cerrar()"
  >
    <form id="form-de-encendido" class="space-y-4" novalidate @submit.prevent="encendido.guardar">
      <p v-if="encendido.encendido" class="text-sm">
        Se dejan de calcular intereses nuevos. Lo ya cobrado no se borra.
      </p>
      <template v-else>
        <p class="rounded-xl bg-trigo-50 p-3 text-sm dark:bg-tierra-800" role="note">{{ AVISO_DE_ENCENDIDO }}</p>
        <CampoInterruptor v-model="edicion.aceptaElAviso" etiqueta="Leí el aviso y lo acepto" />
      </template>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        :longitud-maxima="500"
        ayuda="Queda registrado en la auditoría."
        :error="encendido.errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="encendido.cerrar()">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="form-de-encendido"
        :cargando="encendido.enviando"
        :deshabilitado="!encendido.encendido && !edicion.aceptaElAviso"
      >
        {{ encendido.encendido ? 'Apagar' : 'Encender' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
