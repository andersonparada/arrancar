<script setup lang="ts">
import { Link2, Unlink2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { CargaDePlantacion } from '../../servicios/carga-inicial.api';

/** Los botones de la carga inicial de una plantación: solo los que el servidor dice que se pueden. */
defineProps<{ lectura: CargaDePlantacion | null }>();
const emit = defineEmits<{ ligar: []; desligar: [] }>();
</script>

<template>
  <span v-if="lectura?.puedeLigar" v-permiso="'cultivos.plantaciones.iniciar-produccion'" class="contents">
    <BotonBase variante="secundario" :icono="Link2" @click="emit('ligar')">Ya estaba produciendo</BotonBase>
  </span>
  <span v-if="lectura?.puedeDesligar" v-permiso="'cultivos.plantaciones.iniciar-produccion'" class="contents">
    <BotonBase variante="fantasma" :icono="Unlink2" @click="emit('desligar')">Desligar el activo</BotonBase>
  </span>
</template>
