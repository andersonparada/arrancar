<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { hoyEnIso } from '../../composables/labores/formatos';
import type { EdicionEnDescanso } from '../../composables/novedades/edicion-de-trabajo-en-descanso';
import type { Rechazo } from '../../composables/novedades/usar-trabajo-en-descanso';
import LoProducidoEnDescanso from './LoProducidoEnDescanso.vue';
import type { Trabajador } from '../../servicios/trabajadores.api';

/**
 * Anotar a mano las horas trabajadas en el día de descanso o en un asueto, a varias personas a la vez. El sistema revisa
 * que la fecha lo sea para cada quien y que no se pague dos veces.
 */
const props = defineProps<{
  personas: Trabajador[];
  errores: Record<string, string>;
  rechazos: Rechazo[];
  enviando: boolean;
  desde: string;
  hasta: string;
  conceptosPorUnidad: { valor: string; texto: string }[];
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionEnDescanso>({ required: true });
/** El último día que se puede escribir: el fin del período o hoy, el que llegue primero. */
const maximo = computed(() => (props.hasta && props.hasta < hoyEnIso() ? props.hasta : hoyEnIso()));
const aDestajo = computed(() =>
  props.personas.filter((p) => p.tipoDePagoActual === 'destajo' && edicion.value.personas.includes(p.id)),
);
const periodo = computed(() =>
  props.desde && props.hasta ? `Del ${formatearFecha(props.desde)} al ${formatearFecha(props.hasta)}.` : undefined,
);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Trabajo en descanso o asueto" @cerrar="emit('cerrar')">
    <form id="form-en-descanso" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm">
        Solo lo que no se anotó en El día de la cuadrilla. Estas horas se pagan con el recargo de ley, además del día.
      </p>
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Día trabajado"
        tipo="date"
        requerido
        :maximo="maximo"
        :ayuda="periodo"
        :error="errores.fecha"
      />
      <CampoTexto
        v-model="edicion.horas"
        etiqueta="Horas trabajadas por cada persona"
        modo-de-entrada="decimal"
        requerido
        :error="errores.horas"
      />
      <fieldset class="space-y-1">
        <legend class="text-sm font-medium">Quiénes trabajaron ({{ edicion.personas.length }})</legend>
        <p v-if="!personas.length" class="text-sm">Este grupo de pago no tiene personas activas.</p>
        <div class="max-h-56 overflow-y-auto">
          <label v-for="persona in personas" :key="persona.id" class="flex min-h-10 items-center gap-2 text-sm">
            <input v-model="edicion.personas" type="checkbox" :value="persona.id" class="size-4" />
            {{ persona.nombre }}
          </label>
        </div>
        <p v-if="errores.personas" class="text-sm text-red-700 dark:text-red-300" role="alert">
          {{ errores.personas }}
        </p>
      </fieldset>
      <LoProducidoEnDescanso
        v-if="aDestajo.length"
        v-model="edicion"
        :personas="aDestajo"
        :conceptos="conceptosPorUnidad"
        :error="errores.producido"
      />
      <ul v-if="rechazos.length" class="space-y-1 text-sm text-red-700 dark:text-red-300" role="alert">
        <li v-for="rechazo in rechazos" :key="rechazo.trabajadorId">
          No se anotó a {{ rechazo.nombre }}: {{ rechazo.mensaje }}
        </li>
      </ul>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-en-descanso" :cargando="enviando">Anotar las horas</BotonBase>
    </template>
  </VentanaModal>
</template>
