<script setup lang="ts">
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesEnListaDeCorreccion } from '../../composables/correcciones/detalles-de-correccion';
import {
  ESTADOS_DE_CORRECCION,
  marcasDe,
  tituloDeCorreccion,
  TONOS_DE_CORRECCION,
} from '../../composables/correcciones/textos-de-correccion';
import type { Correccion } from '../../servicios/correcciones.api';

defineProps<{ correcciones: Correccion[] }>();
</script>

<template>
  <ul class="grid grid-cols-1 gap-3 md:grid-cols-2">
    <li v-for="correccion in correcciones" :key="correccion.id">
      <TarjetaDeRegistro
        :titulo="tituloDeCorreccion(correccion)"
        :detalles="detallesEnListaDeCorreccion(correccion)"
        permiso="produccion.correcciones-de-peso.crear"
        :destino="{ name: 'produccion.correcciones.ficha', params: { correccionId: correccion.id } }"
      >
        <template #destacado>
          <div class="mt-1 flex flex-wrap gap-1">
            <InsigniaBase :tono="TONOS_DE_CORRECCION[correccion.estado]">
              {{ ESTADOS_DE_CORRECCION[correccion.estado] }}
            </InsigniaBase>
            <InsigniaBase v-for="marca in marcasDe(correccion)" :key="marca" tono="rojo">{{ marca }}</InsigniaBase>
          </div>
        </template>
      </TarjetaDeRegistro>
    </li>
  </ul>
</template>
