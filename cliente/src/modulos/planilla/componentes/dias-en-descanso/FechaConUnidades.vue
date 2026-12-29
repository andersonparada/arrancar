<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { enPlural } from '../../composables/dia/textos-del-dia';
import { sePuedeRepartir, textoSinTarde } from '../../composables/dias-en-descanso/destajo';
import { DONDE_SE_CORRIGE } from '../../composables/dias-en-descanso/dias-en-descanso';
import { usarReparto } from '../../composables/dias-en-descanso/usar-destajo';
import type { FechaConUnidadesSinSeparar } from '../../servicios/revision.api';

const props = defineProps<{ planillaId: string; fecha: FechaConUnidadesSinSeparar; proponer: boolean }>();
const emitir = defineEmits<{ cambio: [] }>();
const reparto = usarReparto({ planillaId: props.planillaId, alTerminar: () => emitir('cambio') }, () => ({
  fecha: props.fecha,
  proponer: props.proponer,
}));
const { edicion, enviando, elegidas, marcadas, problemas, sePuede } = reparto;
</script>

<template>
  <form class="space-y-2 rounded-xl bg-white p-3 dark:bg-tierra-800" @submit.prevent="reparto.repartir">
    <fieldset class="space-y-3">
      <legend class="font-medium">{{ formatearFecha(fecha.fecha) }} · Unidades en medio asueto</legend>
      <div v-for="persona in fecha.personas" :key="persona.trabajadorId" class="space-y-1">
        <label class="flex min-h-10 items-center gap-2">
          <input v-model="edicion.personas[persona.trabajadorId]!.elegida" type="checkbox" class="size-4" />
          <span>
            {{ persona.nombre }}
            <template v-if="persona.unidades">
              : {{ Number(persona.unidades) }} {{ enPlural(persona.unidad ?? 'unidad', Number(persona.unidades)) }} en
              el día
            </template>
          </span>
        </label>
        <p v-if="persona.seCorrigeEn">
          {{ DONDE_SE_CORRIGE[persona.seCorrigeEn] }} Aquí solo «{{ textoSinTarde(fecha) }}».
        </p>
        <p v-else-if="!persona.unidades">Son de varios conceptos: corríjalas en «Novedades».</p>
        <p v-if="persona.yaConRecargo">
          Ya tiene {{ persona.yaConRecargo.horas }} h con recargo ese día<template
            v-if="persona.yaConRecargo.producido"
          >
            con {{ persona.yaConRecargo.producido }}</template
          >. Si las unidades del día incluyen las de la tarde, escriba cuántas; si son solo de la mañana, 0.
        </p>
        <div v-if="sePuedeRepartir(persona)" class="flex flex-wrap gap-2">
          <CampoTexto
            v-model="edicion.personas[persona.trabajadorId]!.cantidad"
            :etiqueta="`${persona.yaConRecargo ? 'Ya contadas en la tarde' : 'De la tarde'}, ${persona.nombre}`"
            modo-de-entrada="decimal"
            :error="problemas[persona.trabajadorId] ?? undefined"
            class="w-44"
          />
          <CampoTexto
            v-if="!persona.yaConRecargo"
            v-model="edicion.personas[persona.trabajadorId]!.horas"
            :etiqueta="`Horas en la tarde, ${persona.nombre}`"
            modo-de-entrada="decimal"
            class="w-44"
          />
        </div>
      </div>
    </fieldset>
    <CampoTexto v-model="edicion.motivo" etiqueta="Motivo" :longitud-maxima="280" />
    <div class="flex flex-wrap gap-2">
      <BotonBase tipo="submit" :cargando="enviando" :deshabilitado="!sePuede">
        {{ elegidas.length === 1 ? 'Repartir a 1 persona' : `Repartir a las ${elegidas.length}` }}
      </BotonBase>
      <BotonBase variante="secundario" :deshabilitado="enviando || !marcadas" @click="reparto.noTrabajo">
        {{ textoSinTarde(fecha) }}
      </BotonBase>
    </div>
  </form>
</template>
