<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { conOpcionActual } from '../../composables/catalogos/opciones-con-actual';
import { exigeTitular, OPCIONES_DE_TENENCIA } from '../../composables/establecimientos/edicion-de-establecimiento';
import type { EdicionDeEstablecimiento } from '../../composables/establecimientos/edicion-de-establecimiento';
import { especiesParaElegir } from '../../composables/especies';
import { usarEspeciesHabilitadas } from '../../composables/usar-especies-habilitadas';
import SelectorDeEspecies from './SelectorDeEspecies.vue';

/** Los campos del establecimiento; los usa la ventana. */
const props = defineProps<{
  errores: Record<string, string>;
  fincas: OpcionDeRegistro[];
  terceros: OpcionDeRegistro[];
}>();
const edicion = defineModel<EdicionDeEstablecimiento>({ required: true });
const habilitadas = usarEspeciesHabilitadas();

const fincasParaElegir = computed(() =>
  conOpcionActual(props.fincas, edicion.value.localidadId, edicion.value.localidadNombre),
);
const tercerosParaElegir = computed(() =>
  conOpcionActual(props.terceros, edicion.value.titularId, edicion.value.titular),
);
const especiesDisponibles = computed(() => especiesParaElegir(habilitadas.value, edicion.value.especies));
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      v-model="edicion.localidadId"
      etiqueta="Finca"
      :opciones="fincasParaElegir"
      requerido
      :error="errores.localidadId"
    />
    <p v-if="fincas.length <= 1" class="text-sm text-amber-700 dark:text-amber-400" role="status">
      No hay fincas para elegir. Una finca se registra como localidad en Empresas; si ya existe, pida que se la asignen.
    </p>
    <CampoTexto
      v-model="edicion.cue"
      etiqueta="CUE (código único de establecimiento)"
      ayuda="13 dígitos, los de la constancia del MAGA. Puede dejarlo vacío mientras lo tramita."
      modo-de-entrada="numeric"
      :longitud-maxima="13"
      :error="errores.cue"
    />
    <SelectorDeEspecies v-model="edicion.especies" :disponibles="especiesDisponibles" :error="errores.especies" />
    <CampoSelector
      v-model="edicion.tenencia"
      etiqueta="Tenencia"
      :opciones="opcionesDeLista(OPCIONES_DE_TENENCIA, false)"
      requerido
      :error="errores.tenencia"
    />
    <CampoSelector
      v-if="terceros.length > 1 || edicion.titularId"
      v-model="edicion.titularId"
      etiqueta="Titular (de sus terceros)"
      :opciones="tercerosParaElegir"
      :error="errores.titularId"
    />
    <CampoTexto
      v-if="!edicion.titularId"
      v-model="edicion.titular"
      :etiqueta="exigeTitular(edicion.tenencia) ? 'Titular (nombre)' : 'Titular (nombre, si no es la empresa)'"
      :ayuda="exigeTitular(edicion.tenencia) ? 'Una finca arrendada o ajena necesita su titular.' : undefined"
      :requerido="exigeTitular(edicion.tenencia)"
      :error="errores.titular"
    />
    <CampoInterruptor v-model="edicion.inscritoEnMaga" etiqueta="Inscrito en el MAGA" />
    <CampoTexto
      v-if="edicion.inscritoEnMaga"
      v-model="edicion.fechaDeInscripcion"
      etiqueta="Fecha de inscripción"
      tipo="date"
      requerido
      :error="errores.fechaDeInscripcion"
    />
    <CampoInterruptor v-model="edicion.georreferenciadoAnteSat" etiqueta="Georreferenciado ante la SAT" />
    <CampoTexto v-model="edicion.observaciones" etiqueta="Observaciones" multilinea :error="errores.observaciones" />
  </div>
</template>
