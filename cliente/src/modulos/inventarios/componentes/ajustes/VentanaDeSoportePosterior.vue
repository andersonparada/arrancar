<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import {
  avisoDeLaMarca,
  AVISO_DE_SOPORTE_CORREGIBLE,
  AVISO_DE_SOPORTE_TARDIO,
  LARGO_DEL_NUMERO,
  type EdicionDeSoporte,
} from '../../composables/ajustes/soporte-posterior';
import { fechaDeHoy } from '../../composables/compartido/fechas';
import CampoDeArchivo from './CampoDeArchivo.vue';

/** Completar el soporte de un faltante ya aprobado: número, fecha y archivo del acta o la denuncia. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const edicion = defineModel<EdicionDeSoporte>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const hoy = fechaDeHoy();
</script>

<template>
  <VentanaModal :abierta="edicion.linea !== null" titulo="Completar el soporte" @cerrar="emit('cerrar')">
    <form
      v-if="edicion.linea"
      id="form-de-soporte-posterior"
      class="space-y-4"
      novalidate
      @submit.prevent="emit('guardar')"
    >
      <p class="text-sm">
        Faltante de
        {{ formatearCantidadDeInventario(edicion.linea.cantidad.replace('-', ''), edicion.linea.unidadBaseNombre) }} de
        «{{ edicion.linea.articuloNombre }}». Quedará con soporte; las existencias no cambian.
      </p>
      <ul role="note" class="space-y-1 rounded-lg bg-trigo-300/30 px-3 py-2 text-sm dark:bg-trigo-500/20">
        <li>{{ AVISO_DE_SOPORTE_TARDIO }}</li>
        <li v-if="avisoDeLaMarca(edicion.linea)">{{ avisoDeLaMarca(edicion.linea) }}</li>
      </ul>
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.numero"
          etiqueta="Número del acta o la denuncia"
          requerido
          :longitud-maxima="LARGO_DEL_NUMERO"
          :error="errores.soporteNumero"
        />
        <CampoTexto
          v-model="edicion.fecha"
          etiqueta="Fecha del acta (opcional)"
          tipo="date"
          :maximo="hoy"
          :error="errores.soporteFecha"
        />
      </div>
      <CampoDeArchivo
        v-model="edicion.archivo"
        etiqueta="Archivo (PDF o foto)"
        :requerido="!edicion.linea.tieneArchivo"
        :ayuda="edicion.linea.tieneArchivo ? 'Ya hay un archivo: elija otro solo si va a reemplazarlo.' : undefined"
        :error="errores.archivo"
      />
      <p class="text-sm font-medium">{{ AVISO_DE_SOPORTE_CORREGIBLE }}</p>
      <p v-if="enviando" role="status" class="text-sm font-medium">Guardando el soporte. No cierre la página.</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" :disabled="enviando" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-soporte-posterior" :cargando="enviando">Completar soporte</BotonBase>
    </template>
  </VentanaModal>
</template>
