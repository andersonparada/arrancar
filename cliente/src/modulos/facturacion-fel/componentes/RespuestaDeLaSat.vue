<script setup lang="ts">
import { ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { RespuestaDeLaSat } from '../servicios/solicitudes.api';

/** Anotar lo que se vio en la Agencia Virtual. Rechazarla pide el motivo y dice qué pasa después. */
const props = defineProps<{ enviando: boolean }>();
const emit = defineEmits<{ marcar: [respuesta: RespuestaDeLaSat] }>();

const rechazando = ref(false);
const motivo = ref('');
const falta = ref(false);

function rechazar(): void {
  falta.value = motivo.value.trim().length < 5;
  if (!falta.value && !props.enviando) emit('marcar', { aceptacion: 'rechazada', motivo: motivo.value.trim() });
}
</script>

<template>
  <section class="space-y-2" aria-label="Qué dice la SAT">
    <h3 class="text-sm font-semibold">¿Qué dice la SAT de este documento?</h3>
    <div v-if="!rechazando" class="flex flex-wrap gap-2">
      <BotonBase :cargando="enviando" @click="emit('marcar', { aceptacion: 'aceptada' })">La SAT la aceptó</BotonBase>
      <BotonBase variante="peligro" @click="rechazando = true">La SAT la rechazó</BotonBase>
    </div>
    <form v-else class="space-y-2" @submit.prevent="rechazar">
      <p class="text-sm">
        Se quedará sin PDF y sin notas hasta que se emita la que la sustituye. No se envía ninguna anulación.
      </p>
      <label class="block text-sm font-medium">
        Qué dice la SAT del rechazo
        <textarea v-model="motivo" class="campo mt-1 w-full" rows="2" maxlength="300" :aria-invalid="falta" />
      </label>
      <p v-if="falta" role="alert" class="text-sm text-red-700 dark:text-red-400">Escriba al menos 5 letras.</p>
      <div class="flex flex-wrap gap-2">
        <BotonBase tipo="submit" variante="peligro" :cargando="enviando">Anotar el rechazo</BotonBase>
        <BotonBase variante="secundario" @click="rechazando = false">Volver</BotonBase>
      </div>
    </form>
  </section>
</template>
