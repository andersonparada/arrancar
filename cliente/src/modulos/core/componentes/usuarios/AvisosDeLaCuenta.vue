<script setup lang="ts">
import { ShieldAlert } from 'lucide-vue-next';
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { usarAvisosDeLaCuenta } from '../../composables/usuarios/usar-avisos-de-la-cuenta';
import BotonBase from '../BotonBase.vue';
import AvisoDeContrasena from './AvisoDeContrasena.vue';
import PersonasDeLaCuenta from './PersonasDeLaCuenta.vue';

const ruta = useRoute();
const { lista, personas, hayOtrosUsuarios, puedeVerUsuarios, entender } = usarAvisosDeLaCuenta(
  () => ruta.name === 'inicio',
);
/** Con todo marcado como visto deja de llamar la atención: pasa a un tono neutro. */
const tono = computed(() =>
  lista.value.some((aviso) => !aviso.entendidoEn)
    ? 'border-trigo-400 bg-trigo-300/20 dark:border-trigo-500/50 dark:bg-tierra-800'
    : 'border-tierra-200 bg-tierra-50 dark:border-tierra-700 dark:bg-tierra-900',
);
</script>

<template>
  <section
    v-if="lista.length"
    aria-label="Avisos de la cuenta"
    class="mb-6 space-y-3 wrap-anywhere rounded-xl border p-4 text-sm text-tierra-800 print:hidden dark:text-tierra-100"
    :class="tono"
  >
    <div v-for="aviso in lista" :key="aviso.id" class="flex flex-wrap items-start gap-3">
      <ShieldAlert
        class="mt-0.5 size-5 shrink-0"
        :class="aviso.entendidoEn ? 'text-tierra-500' : 'text-trigo-500'"
        aria-hidden="true"
      />
      <AvisoDeContrasena :aviso="aviso" :hay-otros-usuarios="hayOtrosUsuarios" class="min-w-0 flex-1 basis-60" />
      <BotonBase v-if="!aviso.entendidoEn" variante="secundario" @click="entender(aviso.id)">Entendido</BotonBase>
    </div>
    <PersonasDeLaCuenta v-if="personas" :personas="personas" />
    <RouterLink
      v-if="puedeVerUsuarios"
      to="/usuarios"
      class="inline-block font-medium text-campo-800 underline underline-offset-2 dark:text-campo-300"
    >
      Ir a Usuarios
    </RouterLink>
  </section>
</template>
