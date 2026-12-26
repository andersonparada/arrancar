<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import {
  AVISO_DE_IRTRA_EN_EL_CAMPO,
  OPCIONES_DE_ACTIVIDAD,
  OPCIONES_DE_ESTADO,
  avisaDelIrtra,
  camposDeInscripcion,
  sinIrtraPorElCampo,
  type EdicionDeDatosPatronales,
} from '../../composables/datos-patronales/edicion-de-datos-patronales';

/** Los campos de los datos patronales; solo se piden los de la inscripción que corresponden a su estado. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeDatosPatronales>({ required: true });

const aplica = computed(() => camposDeInscripcion(edicion.value.estadoDeInscripcion));
const porTexto = (a: { texto: string }, b: { texto: string }) => a.texto.localeCompare(b.texto, 'es');
const estados = opcionesDeLista(OPCIONES_DE_ESTADO, false).sort(porTexto);
const actividades = opcionesDeLista(OPCIONES_DE_ACTIVIDAD, false).sort(porTexto);
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      v-model="edicion.estadoDeInscripcion"
      etiqueta="Inscripción de la empresa en el IGSS"
      requerido
      :opciones="estados"
      :error="errores.estadoDeInscripcion"
    />
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoTexto
        v-if="aplica.numeroPatronal"
        v-model="edicion.numeroPatronal"
        etiqueta="Número patronal"
        :requerido="edicion.estadoDeInscripcion === 'inscrita'"
        modo-de-entrada="numeric"
        sin-correccion
        :longitud-maxima="12"
        ayuda="Solo dígitos, hasta 12."
        :error="errores.numeroPatronal"
      />
      <CampoTexto
        v-if="aplica.fechaDeInscripcion"
        v-model="edicion.fechaDeInscripcion"
        etiqueta="Fecha de inscripción"
        tipo="date"
        requerido
        :error="errores.fechaDeInscripcion"
      />
      <CampoTexto
        v-if="aplica.fechaDeTramite"
        v-model="edicion.fechaDeTramite"
        etiqueta="Fecha en que inició el trámite"
        tipo="date"
        requerido
        :error="errores.fechaDeTramite"
      />
    </div>

    <CampoInterruptor
      v-model="edicion.aplicaIrtra"
      etiqueta="La empresa paga IRTRA"
      descripcion="Depende de la actividad. Apáguelo solo si la suya no está afecta; entonces hay que explicar el motivo."
    />
    <div v-if="avisaDelIrtra(edicion)" class="space-y-2 rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10">
      <p role="status">{{ AVISO_DE_IRTRA_EN_EL_CAMPO }}</p>
      <BotonBase variante="secundario" pequeno @click="edicion = sinIrtraPorElCampo(edicion)">No lo paga</BotonBase>
    </div>
    <CampoTexto
      v-if="!edicion.aplicaIrtra"
      v-model="edicion.motivoSinIrtra"
      etiqueta="Motivo por el que no paga IRTRA"
      requerido
      multilinea
      contar
      :longitud-maxima="300"
      ayuda="De 10 a 300 caracteres."
      :error="errores.motivoSinIrtra"
    />

    <CampoInterruptor
      v-model="edicion.aplicaIntecap"
      etiqueta="La empresa paga INTECAP"
      descripcion="Apáguelo solo si la empresa está exenta; entonces hay que explicar el motivo."
    />
    <CampoTexto
      v-if="!edicion.aplicaIntecap"
      v-model="edicion.motivoSinIntecap"
      etiqueta="Motivo por el que no paga INTECAP"
      requerido
      multilinea
      contar
      :longitud-maxima="300"
      ayuda="De 10 a 300 caracteres."
      :error="errores.motivoSinIntecap"
    />

    <CampoSelector
      v-model="edicion.actividadPredeterminada"
      etiqueta="Actividad de la empresa"
      requerido
      :opciones="actividades"
      :error="errores.actividadPredeterminada"
    />
    <p class="-mt-2 text-xs text-tierra-600 dark:text-tierra-300">
      Se propone a las condiciones de los trabajadores nuevos; decide el salario mínimo que se compara.
    </p>
    <CampoTexto
      v-model="edicion.libroDeSalariosAutorizacion"
      etiqueta="Autorización del libro de salarios (Ministerio de Trabajo)"
      :longitud-maxima="60"
      :error="errores.libroDeSalariosAutorizacion"
    />
  </div>
</template>
