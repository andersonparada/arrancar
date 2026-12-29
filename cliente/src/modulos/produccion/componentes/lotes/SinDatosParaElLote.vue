<script setup lang="ts">
import { CookingPot, Warehouse } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { avisoSinBodegas } from '@/modulos/core/utilidades/aviso-sin-bodegas';
import type { ParaAnotar } from '../../servicios/lotes.api';

/** Por qué todavía no se puede anotar un lote y cómo se corrige. */
defineProps<{ opciones: ParaAnotar }>();
const router = useRouter();
const sesion = usarSesion();
const veRecetas = sesion.puede('produccion.recetas.ver');
</script>

<template>
  <EstadoVacio
    v-if="!opciones.recetas.length"
    :icono="CookingPot"
    titulo="Todavía no hay recetas en uso"
    descripcion="Para anotar un lote hace falta una receta por lote ya publicada. Si no la ve, pídasela a quien lleva las recetas."
    :accion="veRecetas ? 'Ver recetas' : undefined"
    @accion="router.push({ name: 'produccion.recetas' })"
  />
  <EstadoVacio
    v-else
    :icono="Warehouse"
    titulo="No hay bodega para elegir"
    :descripcion="avisoSinBodegas(sesion.puede('inventarios.bodegas.ver-todas'))"
  />
</template>
