<script setup lang="ts">
import { Wallet } from 'lucide-vue-next';
import PaginacionDeLista from '@/modulos/core/componentes/PaginacionDeLista.vue';
import type { ListaPaginada } from '../../composables/dinero-guardado/usar-lista-paginada';
import type { SalidaDeDinero } from '../../servicios/tipos-de-dinero-guardado';
import ListaDelDinero from './ListaDelDinero.vue';
import TarjetaDeSalida from './TarjetaDeSalida.vue';

defineProps<{ lista: ListaPaginada<SalidaDeDinero> }>();
const emit = defineEmits<{ anular: [salida: SalidaDeDinero] }>();
</script>

<template>
  <ListaDelDinero
    :cargando="lista.cargando.value"
    :fallo="lista.fallo.value"
    :vacia="lista.filas.value.length === 0"
    :icono="Wallet"
    titulo-sin-datos="Todavía no hay salidas"
    texto-sin-datos="Cuando saque dinero del guardado, anótelo con «Anotar una salida»."
    @reintentar="lista.cargar"
  >
    <li v-for="salida in lista.filas.value" :key="salida.id">
      <TarjetaDeSalida :salida="salida" @anular="emit('anular', salida)" />
    </li>
  </ListaDelDinero>
  <PaginacionDeLista
    :model-value="lista.pagina.value"
    :limite="lista.limite"
    :total="lista.total.value"
    @update:model-value="lista.irA"
  />
</template>
