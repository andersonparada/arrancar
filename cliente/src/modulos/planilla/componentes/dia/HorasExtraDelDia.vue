<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { comoNumero, malEscrito } from '../../composables/dia/numeros-del-dia';

/** Se escriben las horas de más (nunca el total) y se muestra la cuenta. */
const props = defineProps<{ jornada: number; corto?: boolean }>();
const horas = defineModel<string>({ required: true });
const abierto = ref(horas.value !== '');
const campo = ref<HTMLElement | null>(null);
/** La casilla aparece con este toque: el foco pasa a ella. */
async function abrir(): Promise<void> {
  abierto.value = true;
  await nextTick();
  campo.value?.querySelector('input')?.focus();
}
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
  <BotonBase v-if="!abierto" variante="fantasma" pequeno @click="abrir">
    {{ corto ? 'Se quedó más tiempo' : 'Hizo horas extra' }}
  </BotonBase>
  <div v-else ref="campo">
    <CampoTexto
      v-model="escritas"
      etiqueta="¿Cuántas horas de más?"
      modo-de-entrada="decimal"
      :ayuda="cuenta || `${corto ? 'Ese día son' : 'Su jornada es de'} ${jornada} horas: escriba solo las de más.`"
      :error="malEscrito(horas) ? 'Escriba las horas como 2 o 1.5.' : undefined"
    />
  </div>
</template>
