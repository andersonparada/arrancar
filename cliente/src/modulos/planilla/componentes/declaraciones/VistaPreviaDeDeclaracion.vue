<script setup lang="ts">
import { Eye } from 'lucide-vue-next';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import {
  detallesDeLaVistaPrevia,
  tituloDeLaDeclaracion,
} from '../../composables/declaraciones/detalles-de-declaracion';
import type { VistaPreviaDeDeclaracion } from '../../servicios/declaraciones.tipos';
import AvisosDeDeclaraciones from './AvisosDeDeclaraciones.vue';
import CuotaMinimaDelIgss from './CuotaMinimaDelIgss.vue';

/** Las cifras de un mes que todavía no termina: no se guarda nada y el mes no se bloquea. */
defineProps<{ vista: VistaPreviaDeDeclaracion }>();
const emit = defineEmits<{ cerrar: [] }>();
</script>

<template>
  <section class="space-y-3" aria-label="Vista previa">
    <div class="flex items-start gap-2 rounded-2xl bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">
      <Eye class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>
        <strong>Vista previa de {{ tituloDeLaDeclaracion(vista.mes) }}.</strong>
        Ese mes todavía no termina: estas cifras no se guardan ni bloquean nada, y cambian si se aprueban más planillas.
        La declaración se prepara, se presenta y se paga desde el primer día del mes siguiente.
        <button type="button" class="font-medium underline" @click="emit('cerrar')">Cerrar la vista previa</button>
      </p>
    </div>
    <AvisosDeDeclaraciones :avisos="vista.avisos" />
    <DatosDelRegistro :detalles="detallesDeLaVistaPrevia(vista)" />
    <CuotaMinimaDelIgss :cuota="vista.cuotaMinima" />
  </section>
</template>
