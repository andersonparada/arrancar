<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { TOTAL_DE_PASOS } from '../../composables/recetas/falta-en-la-receta';

/**
 * «Atrás» y «Siguiente»; en el último paso, guardar o guardar y poner en uso. Con algo ya en uso solo se guarda: la
 * fecha desde la que rige el cambio se elige en la ficha.
 */
defineProps<{ paso: number; enviando: boolean; publicada: boolean }>();
const emit = defineEmits<{ ir: [paso: number]; guardar: [yPublicar: boolean] }>();
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <BotonBase v-if="paso > 0" variante="secundario" @click="emit('ir', paso - 1)">Atrás</BotonBase>
    <BotonBase v-if="paso < TOTAL_DE_PASOS - 1" tipo="submit">Siguiente</BotonBase>
    <BotonBase v-else-if="publicada" :cargando="enviando" @click="emit('guardar', false)">Guardar cambios</BotonBase>
    <template v-else>
      <span v-permiso="'produccion.recetas.publicar'" class="contents">
        <BotonBase :cargando="enviando" @click="emit('guardar', true)">Guardar y poner en uso</BotonBase>
      </span>
      <BotonBase variante="secundario" :cargando="enviando" @click="emit('guardar', false)">
        Guardar sin publicar
      </BotonBase>
    </template>
  </div>
</template>
