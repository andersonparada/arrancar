<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { comoNumero, malEscrito } from '../../composables/dia/numeros-del-dia';

/** «Vino unas horas»: cuántas, de las de su jornada. */
const props = defineProps<{ jornada: number; corto?: boolean }>();
const horas = defineModel<string>({ required: true });
const campo = ref<HTMLElement | null>(null);
/** La casilla aparece al elegir la opción: el foco pasa a ella, salvo que ya venga escrita. */
onMounted(() => !horas.value && campo.value?.querySelector('input')?.focus());
const escritas = computed({
  get: () => horas.value,
  set: (valor: string | number | null) => (horas.value = String(valor ?? '')),
});
const error = computed(() => {
  if (malEscrito(horas.value)) return 'Escriba las horas como 3 o 4.5.';
  return (comoNumero(horas.value) ?? 0) >= props.jornada ? 'Si hizo la jornada, marque «Vino».' : undefined;
});
</script>

<template>
  <div ref="campo">
    <CampoTexto
      v-model="escritas"
      etiqueta="¿Cuántas horas vino?"
      modo-de-entrada="decimal"
      :ayuda="`De ${jornada} horas ${corto ? 'de ese día' : 'de su jornada'}.`"
      :error="error"
    />
  </div>
</template>
