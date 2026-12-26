<script setup lang="ts">
import { Clock } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { textoDelHorario } from '../../composables/horarios/textos-del-horario';
import { usarHorariosCortos } from '../../composables/horarios/usar-horarios-cortos';
import VentanaDeAnularHorario from './VentanaDeAnularHorario.vue';
import VentanaDeHorario from './VentanaDeHorario.vue';

/** El horario corto de la empresa o, con `cuadrillaId`, el de una cuadrilla. */
const props = defineProps<{ cuadrillaId: string | null }>();
const { cargando, lineas, propios, puedeFijar, puedeAnular, alta, baja } = usarHorariosCortos(props.cuadrillaId);
</script>

<template>
  <TarjetaBase>
    <div class="space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-semibold">{{ cuadrillaId ? 'Horario corto' : 'Horario corto de la empresa' }}</h2>
        <BotonBase v-if="puedeFijar" variante="secundario" :icono="Clock" @click="alta.abrir">Fijar horario</BotonBase>
      </div>
      <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <p v-else-if="!lineas.length" class="text-sm text-tierra-500">
        No hay horario corto fijado: cada día se anota como se trabajó.
      </p>
      <ul v-else class="space-y-1 text-sm">
        <li v-for="linea in lineas" :key="linea">{{ linea }}</li>
      </ul>
      <details v-if="propios.length" class="text-sm">
        <summary class="cursor-pointer">Lo que se ha fijado</summary>
        <ul class="mt-2 space-y-2">
          <li v-for="horario in propios" :key="horario.id" class="flex flex-wrap items-center justify-between gap-2">
            <span>{{ textoDelHorario(horario) }}</span>
            <BotonBase v-if="puedeAnular" variante="fantasma" @click="baja.abrir(horario)">Anular</BotonBase>
          </li>
        </ul>
      </details>
    </div>
    <VentanaDeHorario
      v-model="alta.edicion.value"
      :de-cuadrilla="cuadrillaId !== null"
      :errores="alta.errores.value"
      :enviando="alta.enviando.value"
      @cerrar="alta.cerrar"
      @guardar="alta.guardar"
    />
    <VentanaDeAnularHorario
      v-model="baja.motivo.value"
      :abierta="baja.elegido.value !== null"
      :resumen="baja.elegido.value ? textoDelHorario(baja.elegido.value) : ''"
      :errores="baja.errores.value"
      :enviando="baja.enviando.value"
      @cerrar="baja.cerrar"
      @anular="baja.anular"
    />
  </TarjetaBase>
</template>
