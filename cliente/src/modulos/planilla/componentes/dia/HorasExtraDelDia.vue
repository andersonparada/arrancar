<script setup lang="ts">
import { computed, ref } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { comoNumero, malEscrito } from '../../composables/dia/numeros-del-dia';

/** Se escriben las horas de más (nunca el total) y se muestra la cuenta. */
const props = defineProps<{ jornada: number }>();
const horas = defineModel<string>({ required: true });
const abierto = ref(horas.value !== '');
const escritas = computed({
  get: () => horas.value,
  set: (valor: string | number | null) => (horas.value = String(valor ?? '')),
});
const cuenta = computed(() => {
  const extra = comoNumero(horas.value);
  return extra === null ? '' : `${props.jornada} + ${extra} = ${Math.round((props.jornada + extra) * 100) / 100} horas`;
});
</script>

<template>
  <BotonBase v-if="!abierto" variante="fantasma" pequeno @click="abierto = true">Hizo horas extra</BotonBase>
  <CampoTexto
    v-else
    v-model="escritas"
    etiqueta="¿Cuántas horas de más?"
    modo-de-entrada="decimal"
    :ayuda="cuenta || `Su jornada es de ${jornada} horas: escriba solo las de más.`"
    :error="malEscrito(horas) ? 'Escriba las horas como 2 o 1.5.' : undefined"
  />
</template>
