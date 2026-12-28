<script setup lang="ts">
import { computed } from 'vue';
import { Palmtree } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { personasParaElegir } from '../../composables/vacaciones/edicion-de-goce';
import { usarGoceDeVacaciones } from '../../composables/vacaciones/usar-goce-de-vacaciones';
import VentanaDelGoce from './VentanaDelGoce.vue';

/** «Registrar vacaciones» desde las novedades: se elige a la persona entre las del grupo. */
const props = defineProps<{ personas: { id: string; nombre: string }[] }>();
const emit = defineEmits<{ guardado: [] }>();
const ventana = usarGoceDeVacaciones(() => emit('guardado'));
const opciones = computed(() => personasParaElegir(props.personas));
</script>

<template>
  <BotonBase v-permiso="'planilla.novedades.crear'" variante="secundario" :icono="Palmtree" @click="ventana.abrir()">
    Registrar vacaciones
  </BotonBase>
  <VentanaDelGoce :ventana="ventana" :personas="opciones" />
</template>
