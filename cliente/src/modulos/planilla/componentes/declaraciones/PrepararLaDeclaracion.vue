<script setup lang="ts">
import { FilePlus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';

/** Elegir el mes y prepararlo; si ese mes ya tiene declaración, lleva a ella. */
defineProps<{ error?: string; enviando: boolean }>();
const emit = defineEmits<{ preparar: [] }>();
const mes = defineModel<string>({ required: true });
</script>

<template>
  <TarjetaBase>
    <form class="flex flex-col gap-3 sm:flex-row sm:items-end" @submit.prevent="emit('preparar')">
      <div class="sm:w-60">
        <CampoTexto
          v-model="mes"
          etiqueta="Mes que se declara"
          tipo="month"
          requerido
          :error="error"
          ayuda="Se declara y se paga el mes ya terminado, a más tardar el día 20 del siguiente."
        />
      </div>
      <BotonBase tipo="submit" :icono="FilePlus" :cargando="enviando">Preparar declaración</BotonBase>
    </form>
  </TarjetaBase>
</template>
