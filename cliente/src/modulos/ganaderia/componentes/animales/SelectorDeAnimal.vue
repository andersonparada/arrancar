<script setup lang="ts">
import { toRef, watch } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { usarBuscadorDeAnimales } from '../../composables/animales/usar-buscador-de-animales';
import type { Sexo } from '../../servicios/animales.api';

/** Elegir un animal del hato (la madre o el padre si se da `sexo`): se escribe el arete o el nombre y se busca en el servidor. */
const props = defineProps<{
  etiqueta: string;
  sexo?: Sexo;
  textoActual: string;
  error?: string;
  requerido?: boolean;
}>();
const elegido = defineModel<string | null>({ required: true });

const { opciones, buscar, recordarElegido } = usarBuscadorDeAnimales(
  props.sexo ?? null,
  toRef(elegido),
  () => props.textoActual,
);
/** Cómo se lee el elegido, para quien necesite nombrarlo (una confirmación antes de guardar). */
const emit = defineEmits<{ texto: [texto: string] }>();
watch(elegido, (id) => {
  recordarElegido();
  emit('texto', opciones.value.find((opcion) => opcion.valor === id && id !== null)?.texto ?? '');
});
</script>

<template>
  <CampoSelector
    v-model="elegido"
    :etiqueta="etiqueta"
    :opciones="opciones"
    busqueda-en-servidor
    :error="error"
    :requerido="requerido"
    texto-vacio="Escriba el arete para buscar"
    @buscar="buscar"
  />
</template>
