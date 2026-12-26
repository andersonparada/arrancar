<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { esSabado } from '../../composables/dia/causas-del-dia';
import * as horarios from '../../composables/dia/horario-del-dia';
import type { DiaEnEdicion } from '../../composables/dia/edicion-del-dia';
import type { HorarioDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';
import OpcionesDelDia from './OpcionesDelDia.vue';

/** La franja del día corto: lo que ya está fijado no se pregunta. */
const props = defineProps<{ fecha: string; horario?: HorarioDeLaPantalla }>();
const dia = defineModel<DiaEnEdicion>({ required: true });
const titulo = computed(() => (esSabado(props.fecha) ? 'Sábado' : 'Día corto'));
const porUsar = computed(() => horarios.horarioPorUsar(dia.value, props.horario));
/** Sin horario fijado, las horas se dijeron aquí: se pueden cambiar o quitar. */
const dicho = computed(() => props.horario?.modo === 'se_pregunta' && props.horario.puedeResponder);
const HORAS = { '3': '3 horas', '4': '4 horas', '5': '5 horas', '6': '6 horas' };
</script>

<template>
  <div v-if="dia.horasCortas" class="space-y-2 rounded-xl bg-trigo-300/40 p-3 dark:bg-trigo-500/20">
    <p class="text-sm font-medium" role="status">
      {{ titulo }}: {{ horarios.horasEnTexto(dia.horasCortas) }}. Cuenta el día completo.
    </p>
    <template v-if="dicho">
      <OpcionesDelDia
        etiqueta="Cuántas horas es ese día"
        :opciones="HORAS"
        :elegida="String(Number(dia.horasCortas)) as keyof typeof HORAS"
        @elegir="horarios.usarHorario(dia, $event)"
      />
      <BotonBase variante="fantasma" pequeno @click="horarios.usarDiaCompleto(dia)">No fue así</BotonBase>
    </template>
  </div>
  <BotonBase v-if="porUsar" variante="secundario" pequeno @click="horarios.usarHorario(dia, porUsar)">
    Usar el horario de {{ horarios.horasEnTexto(porUsar) }} en este día
  </BotonBase>
  <BotonBase
    v-if="horarios.sobraElDiaCorto(dia, horario)"
    variante="secundario"
    pequeno
    @click="horarios.usarDiaCompleto(dia)"
  >
    Ese día se trabajó completo, no {{ horarios.horasEnTexto(dia.horasCortas!) }}
  </BotonBase>
  <p
    v-if="dia.avisoDeHoras"
    class="rounded-xl bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-300 dark:bg-amber-950/30 dark:text-amber-100 dark:ring-amber-700"
    role="alert"
  >
    {{ dia.avisoDeHoras }}
  </p>
  <p v-if="horarios.debeAvisarALaOficina(dia, fecha, horario)" class="text-sm">{{ horarios.AVISE_A_LA_OFICINA }}</p>
</template>
