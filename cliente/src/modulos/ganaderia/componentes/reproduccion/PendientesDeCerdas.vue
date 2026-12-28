<script setup lang="ts">
import { HeartHandshake, Milk, Stethoscope } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { FilaDeCamada } from '../../composables/reproduccion/filas-de-cerdas';
import type { FilaDePendiente } from '../../composables/reproduccion/filas-de-pendientes';
import SeccionDePendientes from './SeccionDePendientes.vue';

/** Lo propio de las cerdas: repetición de celo, camadas por destetar y destetadas sin servir. */
defineProps<{ porRepetirCelo: FilaDePendiente[]; camadas: FilaDeCamada[]; destetadasSinServir: FilaDePendiente[] }>();
const emit = defineEmits<{
  sigueCargada: [fila: FilaDePendiente];
  servir: [fila: FilaDePendiente];
  destetar: [fila: FilaDeCamada];
}>();
const comoCamada = (fila: FilaDePendiente) => fila as FilaDeCamada;
</script>

<template>
  <SeccionDePendientes
    titulo="¿Repitió celo?"
    ayuda="Cerdas servidas hace unos 18 a 24 días, sin diagnóstico."
    :filas="porRepetirCelo"
    vacio="Ninguna cerda está en días de repetir celo."
  >
    <template #acciones="{ fila }">
      <BotonBase
        v-permiso="'ganaderia.reproduccion.crear'"
        class="min-h-11"
        :icono="Stethoscope"
        pequeno
        @click="emit('sigueCargada', fila)"
      >
        No, sigue cargada
      </BotonBase>
      <BotonBase
        v-permiso="'ganaderia.reproduccion.crear'"
        class="min-h-11"
        variante="secundario"
        :icono="HeartHandshake"
        pequeno
        @click="emit('servir', fila)"
      >
        Sí, repitió
      </BotonBase>
    </template>
  </SeccionDePendientes>

  <SeccionDePendientes
    titulo="Camadas por destetar"
    ayuda="Lechones que ya tienen los días de destete de su empresa."
    :filas="camadas"
    vacio="No hay camadas por destetar."
  >
    <template #acciones="{ fila }">
      <BotonBase
        v-permiso="'ganaderia.reproduccion.crear'"
        class="min-h-11"
        :icono="Milk"
        pequeno
        @click="emit('destetar', comoCamada(fila))"
      >
        Destetar
      </BotonBase>
    </template>
  </SeccionDePendientes>

  <SeccionDePendientes
    titulo="Destetadas sin servir"
    ayuda="Cerdas destetadas hace una semana o más que siguen sin servicio."
    :filas="destetadasSinServir"
    vacio="No hay cerdas destetadas sin servir."
  >
    <template #acciones="{ fila }">
      <BotonBase
        v-permiso="'ganaderia.reproduccion.crear'"
        class="min-h-11"
        :icono="HeartHandshake"
        pequeno
        @click="emit('servir', fila)"
      >
        Servicio
      </BotonBase>
    </template>
  </SeccionDePendientes>
</template>
