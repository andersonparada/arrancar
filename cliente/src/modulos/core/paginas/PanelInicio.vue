<script setup lang="ts">
import { computed, onUnmounted } from 'vue';
import { usarSesion } from '../almacenes/sesion';
import GuiaDePrimerosPasos from '../componentes/GuiaDePrimerosPasos.vue';
import TarjetasDeAcceso from '../componentes/inicio/TarjetasDeAcceso.vue';
import TodasLasPantallas from '../componentes/inicio/TodasLasPantallas.vue';
import { usarAccesosDeInicio } from '../composables/usar-accesos-de-inicio';
import { usarPrimerosPasos } from '../composables/usar-primeros-pasos';

const sesion = usarSesion();
const guia = usarPrimerosPasos();
const accesos = usarAccesosDeInicio();
onUnmounted(guia.cerrar);

const saludo = computed(() => {
  const hora = new Date().getHours();
  if (hora < 12) return 'Buenos días';
  if (hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
});
</script>

<template>
  <div>
    <p class="text-sm font-medium text-campo-700 dark:text-campo-300">{{ sesion.empresa?.nombre }}</p>
    <h1 class="text-2xl font-semibold tracking-tight">{{ saludo }}, {{ sesion.usuario?.nombre.split(' ')[0] }}</h1>
    <p class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">Roles: {{ sesion.rolNombre }}</p>

    <GuiaDePrimerosPasos
      v-if="guia.grupos.value.length || guia.nombresDeNuevos.value.length || guia.avisos.value.length"
      class="mt-6"
      :grupos="guia.grupos.value"
      :nuevos="guia.nombresDeNuevos.value"
      :avisos="guia.avisos.value"
      :desplegada="guia.pedida.value"
      @ocultar="guia.ocultar"
      @omitir="guia.omitir"
      @reanudar="guia.reanudar"
      @ver-nuevos="guia.verNuevos"
    />

    <TarjetasDeAcceso
      v-if="accesos.tarjetas.length"
      :titulo="accesos.bloques.length ? 'Lo de todos los días' : 'Sus pantallas'"
      :accesos="accesos.tarjetas"
    />
    <TodasLasPantallas v-if="accesos.bloques.length" :modulos="accesos.bloques" />
  </div>
</template>
