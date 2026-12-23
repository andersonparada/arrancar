<script setup lang="ts">
import { ListPlus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { ListaDeLabores } from '../../servicios/tipos-de-labor.api';

/** Un botón por cultivo para agregar de una vez sus labores. */
defineProps<{ listas: ListaDeLabores[] }>();
const emit = defineEmits<{ elegir: [clave: string] }>();
</script>

<template>
  <div v-if="listas.length" role="group" aria-labelledby="titulo-labores-sugeridas" class="mb-4">
    <p id="titulo-labores-sugeridas" class="mb-2 text-sm text-tierra-600 dark:text-tierra-300">
      Agregar las labores de un cultivo:
    </p>
    <div class="flex flex-wrap gap-2">
      <BotonBase
        v-for="lista in listas"
        :key="lista.clave"
        variante="secundario"
        :icono="ListPlus"
        @click="emit('elegir', lista.clave)"
      >
        {{ lista.nombre }}
      </BotonBase>
    </div>
  </div>
</template>
