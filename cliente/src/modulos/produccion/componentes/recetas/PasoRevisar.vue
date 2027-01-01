<script setup lang="ts">
import { computed } from 'vue';
import { TriangleAlert } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { EdicionDeReceta } from '../../composables/recetas/edicion-de-receta';
import { avisosDeReceta } from '../../composables/recetas/opciones-de-receta';
import { resumenDeEdicion } from '../../composables/recetas/resumen-de-receta';
import type { CatalogosDeReceta } from '../../composables/recetas/usar-catalogos-de-receta';
import { SE_HACE } from '../../textos';

const props = defineProps<{ edicion: EdicionDeReceta; catalogos: CatalogosDeReceta }>();
const resumen = computed(() => resumenDeEdicion(props.edicion, props.catalogos));
const veCostos = usarSesion().puede('produccion.costos.ver');
const avisos = computed(() => avisosDeReceta(props.edicion, props.catalogos.datos.value.articulos, veCostos));
</script>

<template>
  <div class="space-y-3">
    <TarjetaBase class="space-y-2">
      <h2 class="font-semibold break-words">{{ resumen.titulo }}</h2>
      <p class="text-sm">
        {{ edicion.rinde === 'varios' ? 'Para' : `${SE_HACE[edicion.seHace].corto} · alcanza para` }}
        {{ resumen.alcanza }}
      </p>
      <template v-if="resumen.productos.length">
        <h3 class="text-sm font-medium">Sale</h3>
        <ul class="list-inside list-disc text-sm">
          <li v-for="linea in resumen.productos" :key="linea">{{ linea }}</li>
        </ul>
        <h3 v-if="resumen.ingredientes.length" class="text-sm font-medium">Lleva además</h3>
      </template>
      <ul class="list-inside list-disc text-sm">
        <li v-for="linea in resumen.ingredientes" :key="linea">{{ linea }}</li>
      </ul>
      <p v-if="resumen.extras" class="text-sm">{{ resumen.extras }}</p>
    </TarjetaBase>
    <p v-for="aviso in avisos" :key="aviso" class="flex items-start gap-2 text-sm">
      <TriangleAlert class="size-4 shrink-0 text-trigo-500" aria-hidden="true" />
      {{ aviso }}
    </p>
  </div>
</template>
