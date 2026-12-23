<script setup lang="ts">
import { computed } from 'vue';
import { PackageCheck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';

/** Marcar todo lo que se puede mandar y descargarlo de una vez. */
const props = defineProps<{ listas: string[]; elegidas: number; enviando: boolean }>();
const emit = defineEmits<{ descargar: [] }>();
const marcadas = defineModel<string[]>({ required: true });

const todas = computed(() => props.listas.length > 0 && props.elegidas === props.listas.length);
const marcar = () => (marcadas.value = todas.value ? [] : [...props.listas]);
</script>

<template>
  <div v-permiso="'cuentas-por-cobrar.ventas.descargar-pendientes'" class="flex flex-wrap items-center gap-2">
    <BotonBase variante="secundario" :deshabilitado="listas.length === 0" @click="marcar">
      {{ todas ? 'Desmarcar todas' : `Marcar las ${listas.length} listas` }}
    </BotonBase>
    <BotonBase :icono="PackageCheck" :cargando="enviando" :deshabilitado="elegidas === 0" @click="emit('descargar')">
      Descargar ({{ elegidas }})
    </BotonBase>
  </div>
</template>
