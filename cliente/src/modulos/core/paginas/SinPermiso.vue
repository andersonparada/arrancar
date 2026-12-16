<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { ShieldX } from 'lucide-vue-next';
import { motivoDeSinPermiso, textoDeSinPermiso } from '../acceso/motivo-sin-permiso';
import { usarSesion } from '../almacenes/sesion';
import EstadoVacio from '../componentes/EstadoVacio.vue';

const ruta = useRoute();
const sesion = usarSesion();
const texto = computed(() =>
  textoDeSinPermiso(motivoDeSinPermiso(ruta.query.motivo), sesion.config<string>('core.ayuda.contacto_de_soporte', '')),
);
</script>

<template>
  <EstadoVacio :icono="ShieldX" :titulo="texto.titulo" :descripcion="texto.descripcion">
    <RouterLink to="/" class="text-sm font-medium text-campo-700 underline dark:text-campo-300"
      >Volver al inicio</RouterLink
    >
  </EstadoVacio>
</template>
