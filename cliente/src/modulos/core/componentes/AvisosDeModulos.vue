<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue';
import { modulosCliente } from '@/modulos/indice';
import { usarSesion } from '../almacenes/sesion';

const sesion = usarSesion();

const declarados = modulosCliente.flatMap(({ clave, avisosGenerales = [] }) =>
  avisosGenerales.map(({ permiso, componente }, indice) => ({
    id: `${clave}:${indice}`,
    modulo: clave,
    permiso,
    componente: defineAsyncComponent(componente),
  })),
);

/** Con el módulo apagado o sin permiso no se monta: no pregunta nada al servidor. */
const visibles = computed(() =>
  declarados.filter(({ modulo, permiso }) => sesion.moduloActivo(modulo) && sesion.puede(permiso)),
);
</script>

<template>
  <component :is="aviso.componente" v-for="aviso in visibles" :key="aviso.id" />
</template>
