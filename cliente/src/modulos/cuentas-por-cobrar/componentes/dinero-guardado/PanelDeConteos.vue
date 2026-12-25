<script setup lang="ts">
import { Coins } from 'lucide-vue-next';
import PaginacionDeLista from '@/modulos/core/componentes/PaginacionDeLista.vue';
import type { ListaPaginada } from '../../composables/dinero-guardado/usar-lista-paginada';
import type { AjusteDeConteo, ConteoDeDinero } from '../../servicios/tipos-de-dinero-guardado';
import ListaDelDinero from './ListaDelDinero.vue';
import TarjetaDeConteo from './TarjetaDeConteo.vue';

defineProps<{ lista: ListaPaginada<ConteoDeDinero> }>();
const emit = defineEmits<{
  ajustar: [conteo: ConteoDeDinero];
  anular: [ajuste: AjusteDeConteo, conteo: ConteoDeDinero];
}>();
</script>

<template>
  <ListaDelDinero
    :cargando="lista.cargando.value"
    :fallo="lista.fallo.value"
    :vacia="lista.filas.value.length === 0"
    :icono="Coins"
    titulo-sin-datos="Todavía no se ha contado"
    texto-sin-datos="Anote primero lo atrasado y después pulse «Contar el dinero»."
    @reintentar="lista.cargar"
  >
    <li v-for="(conteo, posicion) in lista.filas.value" :key="conteo.id">
      <TarjetaDeConteo
        :conteo="conteo"
        :es-el-ultimo="lista.pagina.value === 1 && posicion === 0"
        @ajustar="emit('ajustar', conteo)"
        @anular="emit('anular', $event, conteo)"
      />
    </li>
  </ListaDelDinero>
  <PaginacionDeLista
    :model-value="lista.pagina.value"
    :limite="lista.limite"
    :total="lista.total.value"
    @update:model-value="lista.irA"
  />
</template>
