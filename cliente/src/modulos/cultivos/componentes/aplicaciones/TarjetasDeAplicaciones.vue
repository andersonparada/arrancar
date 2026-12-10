<script setup lang="ts">
import { Ban, FlaskConical } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { resumenDeAplicacion, tituloDeAplicacion } from '../../composables/aplicaciones/detalles-de-aplicacion';
import type { Aplicacion } from '../../servicios/aplicaciones.api';

/** Las aplicaciones como tarjetas (aptas para el celular), con «Anular» a quien puede y mientras la aplicación siga vigente. */
defineProps<{ aplicaciones: Aplicacion[]; cargando: boolean; hayFiltros: boolean }>();
const emit = defineEmits<{ anular: [aplicacion: Aplicacion] }>();
</script>

<template>
  <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <EstadoVacio
    v-else-if="!aplicaciones.length"
    :icono="FlaskConical"
    :titulo="hayFiltros ? 'Ninguna aplicación con esos filtros' : 'Todavía no hay aplicaciones'"
    :descripcion="
      hayFiltros
        ? 'Quite los filtros para ver todas.'
        : 'Las aplicaciones se registran desde Campo, con los insumos que salen de la bodega. Así el ciclo carga su costo y queda el registro de carencia.'
    "
  />
  <ul v-else class="grid gap-3 md:grid-cols-2">
    <li v-for="aplicacion in aplicaciones" :key="aplicacion.id">
      <TarjetaDeRegistro
        :titulo="tituloDeAplicacion(aplicacion)"
        :detalles="resumenDeAplicacion(aplicacion)"
        permiso="cultivos.aplicaciones.anular"
        :inactivo="false"
        :insignia="aplicacion.estado === 'anulada' ? 'Anulada' : undefined"
        sin-editar
      >
        <template v-if="aplicacion.estado === 'vigente'" #acciones-extra>
          <span v-permiso="'cultivos.aplicaciones.anular'" class="contents">
            <BotonBase variante="fantasma" pequeno :icono="Ban" @click="emit('anular', aplicacion)">Anular</BotonBase>
          </span>
        </template>
      </TarjetaDeRegistro>
    </li>
  </ul>
</template>
