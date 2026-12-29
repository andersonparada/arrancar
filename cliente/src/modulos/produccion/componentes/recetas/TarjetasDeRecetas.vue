<script setup lang="ts">
import { CookingPot } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { VACIOS_PRODUCCION } from '../../ayuda';
import { detallesEnLista } from '../../composables/recetas/detalles-de-receta';
import type { RecetaEnLista } from '../../servicios/recetas.api';

defineProps<{ recetas: RecetaEnLista[]; cargando: boolean }>();
const emit = defineEmits<{ nueva: [] }>();
const puedeCrear = usarSesion().puede('produccion.recetas.crear');
</script>

<template>
  <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <EstadoVacio
    v-else-if="!recetas.length"
    :icono="CookingPot"
    :titulo="VACIOS_PRODUCCION.recetas.titulo"
    :descripcion="VACIOS_PRODUCCION.recetas.descripcion"
    :accion="puedeCrear ? VACIOS_PRODUCCION.recetas.accion : undefined"
    @accion="emit('nueva')"
  />
  <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
    <li v-for="receta in recetas" :key="receta.id">
      <TarjetaDeRegistro
        :titulo="receta.nombre"
        :detalles="detallesEnLista(receta)"
        permiso="produccion.recetas.editar"
        :inactivo="!receta.activa"
        :destino="{ name: 'produccion.recetas.ficha', params: { recetaId: receta.id } }"
      />
    </li>
  </ul>
</template>
