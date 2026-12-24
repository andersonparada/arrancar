<script setup lang="ts">
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { computed } from 'vue';
import { ChevronRight } from 'lucide-vue-next';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import { marcaDeMoneda } from '../../composables/documentos/moneda-del-documento';
import type { LineaEnEdicion } from '../../composables/documentos/lineas-del-documento';

/** «Más montos de la factura»: plegado, y abierto solo si la línea ya trae un monto o un error de aquí. */
const props = defineProps<{ errores: Record<string, string>; moneda: string }>();
const linea = defineModel<LineaEnEdicion>({ required: true });

const abierto = computed(() => !!props.errores.otrosImpuestos || Number(linea.value.otrosImpuestos) > 0);
</script>

<template>
  <DetallePlegable :abrir="abierto" class="group rounded-lg ring-1 ring-tierra-200/70 dark:ring-tierra-700">
    <summary
      class="flex cursor-pointer list-none items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-tierra-700 focus-visible:outline-2 focus-visible:outline-campo-500 dark:text-tierra-200 [&::-webkit-details-marker]:hidden"
    >
      <ChevronRight class="size-4 shrink-0 transition-transform group-open:rotate-90" aria-hidden="true" />
      Más montos de la factura
    </summary>
    <div class="grid grid-cols-1 gap-3 px-3 pt-1 pb-3 sm:grid-cols-2">
      <CampoNumero
        v-model="linea.otrosImpuestos"
        :revisar="errorDeMonto"
        paso="any"
        :etiqueta="`Otros impuestos (tasa municipal, turismo, timbre…) (${marcaDeMoneda(moneda)})`"
        ayuda="Si la factura trae un impuesto que no es IVA ni IDP, escríbalo aquí. Ya está incluido en el total y no paga IVA."
        :error="errores.otrosImpuestos"
      />
    </div>
  </DetallePlegable>
</template>
