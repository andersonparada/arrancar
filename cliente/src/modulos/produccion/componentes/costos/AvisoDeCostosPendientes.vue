<script setup lang="ts">
import AvisoDeRequisito from '@/modulos/core/componentes/AvisoDeRequisito.vue';
import { usarAvisoDeCostos } from '../../composables/costos/usar-aviso-de-costos';

const mensaje = usarAvisoDeCostos();
</script>

<template>
  <AvisoDeRequisito
    v-if="mensaje"
    class="mb-4"
    :mensaje="mensaje"
    ruta="/produccion/costos"
    texto-del-enlace="Poner los costos al día"
  />
</template>
