<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { errorDeCifra } from '@/modulos/core/utilidades/cifra-escrita';
import { opcionesDeRegistros } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeJornada } from '../../composables/jornadas/edicion-de-jornada';
import type { CuadrillaParaAnotar, OpcionesDeJornada } from '../../servicios/jornadas.api';
import ContadorDePersonas from './ContadorDePersonas.vue';

/** Cuadrilla, fecha, localidad y cuántos fueron: sin nombres, para anotarlo en el lugar de trabajo. */
const props = defineProps<{
  errores: Record<string, string>;
  cuadrillas: { valor: string; texto: string; grupo: string }[];
  cuadrilla?: CuadrillaParaAnotar;
  opciones: OpcionesDeJornada;
  tope: number;
  hoy: string;
  /** Al corregir, la cuadrilla no se cambia. */
  corrigiendo: boolean;
}>();
const emit = defineEmits<{ cuadrilla: [id: string | null]; personas: [personas: number] }>();
const edicion = defineModel<EdicionDeJornada>({ required: true });

const localidades = computed(() => opcionesDeRegistros(props.opciones.localidades, (l) => l.nombre, true));

function alCambiarJornales(valor: string | number | null | undefined): void {
  edicion.value.jornales = String(valor ?? '');
  edicion.value.jornalesTocados = edicion.value.jornales.trim() !== '';
}
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      :model-value="edicion.cuadrillaId"
      etiqueta="Cuadrilla"
      requerido
      texto-vacio="Elija la cuadrilla"
      :opciones="cuadrillas"
      :deshabilitado="corrigiendo"
      :error="errores.cuadrillaId"
      @update:model-value="(id) => emit('cuadrilla', id ?? null)"
    />
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" requerido :maximo="hoy" :error="errores.fecha" />
      <CampoSelector
        v-model="edicion.localidadId"
        etiqueta="Localidad"
        requerido
        :opciones="localidades"
        :deshabilitado="!opciones.jornadasEnOtraLocalidad"
        :error="errores.localidadId"
      />
    </div>
    <div class="grid gap-4 sm:grid-cols-3">
      <ContadorDePersonas
        :personas="edicion.personas"
        :tope="tope"
        :error="errores.personas"
        @cambiar="(n) => emit('personas', n)"
      />
      <CampoTexto
        :model-value="edicion.jornales"
        etiqueta="Jornales"
        modo-de-entrada="decimal"
        :revisar="errorDeCifra"
        ayuda="Días y medios días de todos."
        :error="errores.jornales"
        @update:model-value="alCambiarJornales"
      />
      <CampoTexto
        v-if="cuadrilla?.unidad"
        v-model="edicion.unidades"
        :etiqueta="`Unidades (${cuadrilla.unidad}, opcional)`"
        modo-de-entrada="decimal"
        :revisar="errorDeCifra"
        :error="errores.unidades"
      />
    </div>
    <CampoTexto
      v-model="edicion.observaciones"
      etiqueta="Observaciones (opcional)"
      :longitud-maxima="300"
      :error="errores.observaciones"
    />
    <CampoTexto
      v-if="corrigiendo"
      v-model="edicion.motivo"
      etiqueta="Por qué se corrige"
      multilinea
      requerido
      :longitud-maxima="300"
      :error="errores.motivo"
    />
  </div>
</template>
