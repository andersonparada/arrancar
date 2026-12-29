<script setup lang="ts">
import { computed } from 'vue';
import { CalendarCheck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { mesTerminado, nombreDelPeriodo } from '../composables/logica-de-cierre';
import type { ClaveDePeriodo } from '../servicios/periodos.api';

/** Un mes que se puede cerrar ahora, con su botón; `hoy` es `AAAA-MM-DD`. */
const props = defineProps<{ titulo: string; periodo: ClaveDePeriodo; hoy: string }>();
const emit = defineEmits<{ revisar: [] }>();
const terminado = computed(() => mesTerminado(props.periodo, props.hoy));
</script>

<template>
  <TarjetaBase class="flex flex-wrap items-center justify-between gap-3">
    <div>
      <p class="text-xs text-tierra-500">{{ titulo }}</p>
      <p class="text-xl font-semibold">{{ nombreDelPeriodo(periodo) }}</p>
      <p v-if="!terminado" class="text-xs text-tierra-500">
        Todavía no termina: podrá cerrarlo desde el día siguiente a su último día.
      </p>
    </div>
    <BotonBase
      v-if="terminado"
      v-permiso="'contabilidad.periodos.cerrar'"
      :icono="CalendarCheck"
      :aria-label="`Revisar y cerrar ${nombreDelPeriodo(periodo)}`"
      @click="emit('revisar')"
    >
      Revisar y cerrar
    </BotonBase>
  </TarjetaBase>
</template>
