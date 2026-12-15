<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import {
  OPCIONES_DE_REPETICION,
  opcionesDeMes,
  type EdicionDeAsuetoDeEmpresa,
} from '../../composables/asuetos-de-empresa/edicion-de-asueto-de-empresa';

/** Los campos del asueto de la empresa: según se repita cada año o sea de una sola fecha, piden mes y día o la fecha. */
defineProps<{
  errores: Record<string, string>;
  localidades: OpcionDeRegistro[];
  /** Falso si el usuario no puede ver las localidades de la empresa: entonces no se puede elegir otra. */
  puedeElegirLocalidad: boolean;
}>();
const edicion = defineModel<EdicionDeAsuetoDeEmpresa>({ required: true });
const repeticiones = opcionesDeLista(OPCIONES_DE_REPETICION, false);
const meses = opcionesDeMes();
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      v-model="edicion.localidadId"
      etiqueta="Dónde rige"
      :opciones="localidades"
      ayuda="Déjelo en «Todas las localidades» si lo concede a toda la empresa."
      :deshabilitado="!puedeElegirLocalidad && edicion.id !== null"
      :error="errores.localidadId"
    />
    <p v-if="!puedeElegirLocalidad" class="-mt-2 text-xs text-tierra-600 dark:text-tierra-300">
      Para limitarlo a una localidad hace falta el permiso de ver las localidades de la empresa.
    </p>
    <CampoTexto
      v-model="edicion.nombre"
      etiqueta="Nombre del asueto"
      requerido
      :longitud-maxima="80"
      :error="errores.nombre"
    />
    <CampoSelector
      v-model="edicion.repeticion"
      etiqueta="Cuándo se concede"
      requerido
      :opciones="repeticiones"
      :error="errores.repeticion"
    />
    <div v-if="edicion.repeticion === 'anual'" class="grid gap-4 sm:grid-cols-2">
      <CampoSelector v-model="edicion.mes" etiqueta="Mes" requerido :opciones="meses" :error="errores.mes" />
      <CampoTexto v-model="edicion.dia" etiqueta="Día" tipo="number" requerido :error="errores.dia" />
    </div>
    <CampoTexto
      v-else
      v-model="edicion.fecha"
      etiqueta="Fecha"
      tipo="date"
      requerido
      ayuda="En el año de esa fecha reemplaza al asueto anual de la misma localidad, si lo hay."
      :error="errores.fecha"
    />
    <CampoInterruptor v-model="edicion.medioDia" etiqueta="Solo medio día" descripcion="Se paga como medio asueto." />
    <CampoInterruptor
      v-model="edicion.activo"
      etiqueta="Activo"
      descripcion="Si ya lo pagó más de un año, inactivarlo puede ser quitar un derecho adquirido: el sistema se lo avisará."
    />
  </div>
</template>
