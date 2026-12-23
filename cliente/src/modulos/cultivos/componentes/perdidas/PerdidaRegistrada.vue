<script setup lang="ts">
import { CheckCircle2, CloudHail, Copy, Tractor } from 'lucide-vue-next';
import { onMounted, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { loPerdido, numeroDePerdida } from '../../composables/perdidas/detalles-de-perdida';
import type { Perdida } from '../../servicios/perdidas.api';
import AccionesDelActa from './AccionesDelActa.vue';

/** Lo que se ve al guardar: el número, lo que se dio de baja, los avisos del servidor y qué hacer ahora. */
defineProps<{ perdida: Perdida }>();
const emit = defineEmits<{ otra: []; irALaLista: []; volverACampo: []; adjuntar: [] }>();
const encabezado = ref<HTMLElement | null>(null);

/** El foco pasa al aviso para que el lector de pantalla lo lea y el teclado siga desde ahí. */
onMounted(() => encabezado.value?.focus());
</script>

<template>
  <TarjetaBase class="space-y-4">
    <div class="flex items-start gap-3">
      <CheckCircle2 class="mt-0.5 size-6 shrink-0 text-campo-700 dark:text-campo-400" aria-hidden="true" />
      <div>
        <h2 ref="encabezado" tabindex="-1" class="text-lg font-semibold outline-none" role="status">
          Pérdida {{ numeroDePerdida(perdida) }} registrada
        </h2>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          Se dio de baja a gasto del ciclo {{ perdida.cicloCodigo
          }}<template v-if="loPerdido(perdida)">: {{ loPerdido(perdida) }}</template
          >.
        </p>
      </div>
    </div>
    <ul v-if="perdida.avisos.length" class="space-y-2" aria-label="Avisos de la pérdida">
      <li
        v-for="aviso in perdida.avisos"
        :key="aviso.codigo"
        class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
      >
        {{ aviso.mensaje }}
      </li>
    </ul>
    <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Acta o foto de la pérdida">
      <AccionesDelActa :perdida="perdida" @adjuntar="emit('adjuntar')" />
    </div>
    <div class="flex flex-wrap gap-2">
      <BotonBase :icono="Copy" @click="emit('otra')">Registrar otra</BotonBase>
      <BotonBase variante="secundario" :icono="Tractor" @click="emit('volverACampo')">Volver a Campo</BotonBase>
      <BotonBase
        v-permiso="'cultivos.perdidas.ver'"
        variante="secundario"
        :icono="CloudHail"
        @click="emit('irALaLista')"
        >Ver las pérdidas</BotonBase
      >
    </div>
  </TarjetaBase>
</template>
