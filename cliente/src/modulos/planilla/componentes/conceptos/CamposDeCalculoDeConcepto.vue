<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import {
  OPCIONES_DE_BASE,
  camposQueAplican,
  etiquetaDelValor,
  type EdicionDeConcepto,
} from '../../composables/conceptos/edicion-de-concepto';
import type { Concepto } from '../../servicios/conceptos.api';
import EditorDeFormula from './EditorDeFormula.vue';

/** Los datos del cálculo: solo se piden los que la forma de calcular elegida necesita. */
const props = defineProps<{ errores: Record<string, string>; otros: Concepto[] }>();
const edicion = defineModel<EdicionDeConcepto>({ required: true });

const aplica = computed(() =>
  camposQueAplican(edicion.value.formaDeCalculo, edicion.value.naturaleza, edicion.value.baseDePorcentaje),
);
const bases = opcionesDeLista(OPCIONES_DE_BASE, false).sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
const posiblesBases = computed(() => [...props.otros].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
</script>

<template>
  <div class="space-y-4">
    <CampoTexto
      v-if="aplica.valor"
      v-model="edicion.valor"
      :etiqueta="etiquetaDelValor(edicion.formaDeCalculo)"
      modo-de-entrada="decimal"
      sin-correccion
      ayuda="Es el valor que se propone al asignar el concepto a un trabajador; ahí se puede cambiar."
      :error="errores.valor"
    />
    <CampoInterruptor
      v-if="aplica.proporcional"
      v-model="edicion.proporcional"
      etiqueta="Proporcional a los días pagados"
      descripcion="Si el trabajador no completa el período, el monto se paga en proporción."
    />
    <CampoTexto
      v-if="aplica.unidad"
      v-model="edicion.unidad"
      etiqueta="Unidad"
      requerido
      :longitud-maxima="30"
      ayuda="Qué se cuenta: quintal, surco, tarea…"
      :error="errores.unidad"
    />
    <template v-if="aplica.base">
      <CampoSelector
        v-model="edicion.baseDePorcentaje"
        etiqueta="Porcentaje de"
        requerido
        :opciones="bases"
        texto-vacio="Elija la base"
        :error="errores.baseDePorcentaje"
      />
      <fieldset v-if="aplica.conceptosBase" class="space-y-2">
        <legend class="text-sm font-medium text-tierra-700 dark:text-tierra-200">
          Conceptos que suman la base<span class="text-red-600" aria-hidden="true"> *</span>
        </legend>
        <p v-if="!posiblesBases.length" class="text-sm text-tierra-500">Todavía no hay otros conceptos.</p>
        <div
          class="grid max-h-60 gap-1 overflow-y-auto rounded-lg p-2 ring-1 ring-tierra-200 sm:grid-cols-2 dark:ring-tierra-700"
        >
          <label v-for="otro in posiblesBases" :key="otro.id" class="flex items-center gap-2 text-sm">
            <input v-model="edicion.conceptosBaseIds" type="checkbox" :value="otro.id" class="size-4 rounded" />
            <span class="truncate">{{ otro.nombre }} ({{ otro.codigo }})</span>
          </label>
        </div>
        <p v-if="errores.conceptosBaseIds" class="text-sm text-red-700 dark:text-red-400">
          {{ errores.conceptosBaseIds }}
        </p>
      </fieldset>
    </template>
    <EditorDeFormula
      v-if="aplica.formula"
      v-model="edicion.formulaTexto"
      :conceptos="otros"
      :error="errores.formulaTexto"
    />
    <CampoTexto
      v-if="aplica.referencia"
      v-model="edicion.referenciaDeProductividad"
      etiqueta="Sistema de productividad que la respalda"
      requerido
      multilinea
      contar
      :longitud-maxima="300"
      ayuda="El sistema de metas o el acuerdo documentado (de 10 a 300 caracteres). Sin él, el bono se registra como bonificación voluntaria."
      :error="errores.referenciaDeProductividad"
    />
  </div>
</template>
