<script setup lang="ts">
import { toRef, watch } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { usarBuscadorDePersonas } from '../../composables/trabajadores/usar-buscador-de-personas';

/** Elegir a la persona de Terceros escribiendo su nombre: se busca en el servidor y solo salen personas individuales. */
defineProps<{ error?: string }>();
const elegida = defineModel<string | null>({ required: true });

const { opciones, aviso, buscar, recordarElegida } = usarBuscadorDePersonas(toRef(elegida));
watch(elegida, recordarElegida);
</script>

<template>
  <CampoSelector
    v-model="elegida"
    etiqueta="Persona"
    :opciones="opciones"
    requerido
    busqueda-en-servidor
    :aviso-en-lista="aviso"
    :error="error"
    texto-vacio="Escriba el nombre para buscar"
    @buscar="buscar"
  />
</template>
