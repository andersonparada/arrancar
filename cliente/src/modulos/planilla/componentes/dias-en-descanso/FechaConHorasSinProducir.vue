<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { usarHorasSinProducir } from '../../composables/dias-en-descanso/usar-destajo';
import type { FechaConHorasSinProducir } from '../../servicios/revision.api';

const props = defineProps<{
  planillaId: string;
  fecha: FechaConHorasSinProducir;
  conceptos: { valor: string; texto: string }[];
  /** Los trabajadores a quienes, además, se les pregunta abajo por las unidades de ese día (medio asueto). */
  conPregunta: string[];
}>();
const emitir = defineEmits<{ cambio: [] }>();
const { edicion, enviando, problema, guardar } = usarHorasSinProducir(
  { planillaId: props.planillaId, alTerminar: () => emitir('cambio') },
  { fecha: () => props.fecha, conceptoId: props.conceptos.length === 1 ? props.conceptos[0]!.valor : '' },
);
const MODOS = [
  { valor: 'producido', texto: 'Anotar lo producido' },
  { valor: 'otra', texto: 'Hizo otra labor por hora o por día' },
] as const;
const PAGOS = [
  { valor: 'dia', texto: 'Por día' },
  { valor: 'hora', texto: 'Por hora' },
];
</script>

<template>
  <form class="space-y-2 rounded-xl bg-white p-3 dark:bg-tierra-800" @submit.prevent="guardar">
    <fieldset class="flex flex-wrap gap-x-4">
      <legend class="font-medium">{{ formatearFecha(fecha.fecha) }} · Horas sin lo producido</legend>
      <label v-for="modo in MODOS" :key="modo.valor" class="flex min-h-10 items-center gap-2">
        <input v-model="edicion.modo" type="radio" :value="modo.valor" class="size-4" />
        {{ modo.texto }}
      </label>
    </fieldset>
    <CampoSelector
      v-if="edicion.modo === 'producido'"
      v-model="edicion.conceptoId"
      etiqueta="Qué produjo"
      :opciones="conceptos"
      texto-vacio="Elija el concepto"
      :ayuda="conceptos.length ? undefined : 'No hay conceptos por unidad: créelo en «Conceptos».'"
    />
    <CampoSelector v-else v-model="edicion.por" etiqueta="La tarifa es" :opciones="PAGOS" />
    <div v-for="persona in fecha.personas" :key="persona.trabajadorId" class="flex flex-wrap items-end gap-2">
      <label class="flex min-h-10 flex-1 items-center gap-2">
        <input v-model="edicion.elegidas" type="checkbox" :value="persona.trabajadorId" class="size-4" />
        <span>
          {{ persona.nombre }} ({{ persona.horas }} h)
          <span v-if="persona.unidadesDelDia" class="block">
            Ese día ya hay {{ persona.unidadesDelDia }}: anote aquí solo lo de estas horas<template
              v-if="conPregunta.includes(persona.trabajadorId)"
              >&#32;y, abajo, confirme cuántas de esas ya las incluyen</template
            >.
          </span>
        </span>
      </label>
      <CampoTexto
        v-if="edicion.modo === 'producido'"
        v-model="edicion.cantidades[persona.trabajadorId]"
        :etiqueta="`Unidades de ${persona.nombre}`"
        modo-de-entrada="decimal"
        class="w-44"
      />
      <CampoTexto
        v-else
        v-model="edicion.tarifas[persona.trabajadorId]"
        :etiqueta="`Tarifa de ${persona.nombre} (Q)`"
        modo-de-entrada="decimal"
        class="w-44"
      />
    </div>
    <CampoTexto
      v-model="edicion.motivo"
      :etiqueta="edicion.modo === 'otra' ? 'Qué otra labor hizo' : 'Motivo (opcional)'"
      :longitud-maxima="300"
    />
    <p v-if="problema" class="text-tierra-600 dark:text-tierra-300">{{ problema }}</p>
    <BotonBase tipo="submit" :cargando="enviando" :deshabilitado="Boolean(problema)">
      Guardar {{ edicion.elegidas.length === 1 ? '1 persona' : `${edicion.elegidas.length} personas` }}
    </BotonBase>
  </form>
</template>
