<script setup lang="ts">
import { computed } from 'vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDeTarjeta } from '../../composables/animales/detalles-de-animal';
import { etiquetasDeAnimal, tituloDeAnimal } from '../../composables/animales/filtros-del-hato';
import { detallesDePesoDelAnimal } from '../../composables/pesos/avance-en-listas';
import { usarUnidadDePeso } from '../../composables/animales/usar-unidad-de-peso';
import type { AnimalEnLista } from '../../servicios/animales.api';

/** Un animal en la lista del hato (con la especie solo si hay varias): su arete bien grande, lo que conviene notar y a dónde lleva (su ficha). */
const props = withDefaults(defineProps<{ animal: AnimalEnLista; conEspecie?: boolean }>(), { conEspecie: true });
const { unidad } = usarUnidadDePeso();
const detalles = computed(() => [
  ...detallesDeTarjeta(props.animal, props.conEspecie),
  ...detallesDePesoDelAnimal(props.animal, unidad.value),
]);
const etiquetas = computed(() => etiquetasDeAnimal(props.animal).join(' · '));
</script>

<template>
  <TarjetaDeRegistro
    :titulo="tituloDeAnimal(animal)"
    :detalles="detalles"
    permiso="ganaderia.animales.editar"
    :insignia="etiquetas || undefined"
    :destino="{ name: 'ganaderia.animales.ficha', params: { animalId: animal.id } }"
  >
    <template v-if="animal.arete && animal.nombre" #destacado>
      <p class="truncate text-sm text-tierra-600 dark:text-tierra-300">{{ animal.nombre }}</p>
    </template>
  </TarjetaDeRegistro>
</template>
