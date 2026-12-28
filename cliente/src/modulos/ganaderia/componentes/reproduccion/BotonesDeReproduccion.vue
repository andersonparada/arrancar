<script setup lang="ts">
import { Baby, Droplets, HeartHandshake, Milk, Stethoscope } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';

/** Lo que se anota de una hembra. En cerdas no hay secado, y se desteta la camada que falte. */
defineProps<{ esCerda: boolean; enLactancia: boolean; conCamadaPorDestetar: boolean }>();
const emit = defineEmits<{ servicio: []; diagnostico: []; parto: []; secar: []; destetar: [] }>();
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <BotonBase :icono="HeartHandshake" @click="emit('servicio')">Servicio</BotonBase>
    <BotonBase :icono="Stethoscope" @click="emit('diagnostico')">{{ esCerda ? 'Diagnóstico' : 'Palpar' }}</BotonBase>
    <BotonBase :icono="Baby" @click="emit('parto')">Parto</BotonBase>
    <BotonBase v-if="conCamadaPorDestetar" :icono="Milk" @click="emit('destetar')">Destetar</BotonBase>
    <BotonBase v-if="enLactancia && !esCerda" variante="secundario" :icono="Droplets" @click="emit('secar')">
      Secar
    </BotonBase>
  </div>
</template>
