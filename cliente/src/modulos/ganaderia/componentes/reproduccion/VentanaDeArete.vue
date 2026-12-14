<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeArete } from '../../composables/reproduccion/edicion-de-arete';

/** Ponerle arete a un animal que no lo tiene (casi siempre una cría recién nacida). */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeArete>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="`Poner arete${edicion.animal ? ` · ${edicion.animal.rotulo}` : ''}`"
    @cerrar="emit('cerrar')"
  >
    <form id="form-arete" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoTexto
        v-model="edicion.arete"
        etiqueta="Número del arete"
        modo-de-entrada="numeric"
        :longitud-maxima="20"
        sin-correccion
        requerido
        :error="errores.nuevo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-arete" :cargando="enviando">Poner arete</BotonBase>
    </template>
  </VentanaModal>
</template>
