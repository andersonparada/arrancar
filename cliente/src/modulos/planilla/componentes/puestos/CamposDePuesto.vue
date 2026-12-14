<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeRegistros } from '@/modulos/core/utilidades/edicion';
import type { EdicionDePuesto } from '../../composables/puestos/edicion-de-puesto';
import {
  OPCIONES_DE_ACTIVIDAD,
  OPCIONES_DE_CLASE,
  OPCIONES_DE_DESTINO,
  OPCIONES_DE_NATURALEZA,
  opcionesPorNombre,
} from '../../composables/puestos/opciones-de-puesto';
import type { DepartamentoParaPuesto } from '../../servicios/puestos.api';

/** Qué es el puesto: nombre, funciones, dónde se ubica y la clase de trabajo. Cómo se paga va en `CamposDePagoDelPuesto`. */
const props = defineProps<{ errores: Record<string, string>; departamentos: DepartamentoParaPuesto[] }>();
const edicion = defineModel<EdicionDePuesto>({ required: true });

const opcionesDeDepartamento = computed(() =>
  opcionesDeRegistros(
    props.departamentos
      .filter((departamento) => departamento.activo || departamento.id === edicion.value.departamentoId)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    (departamento) => departamento.nombre,
    false,
  ),
);
</script>

<template>
  <div class="space-y-4">
    <CampoTexto
      v-model="edicion.nombre"
      etiqueta="Nombre del puesto"
      requerido
      :longitud-maxima="80"
      placeholder="Cortador de café, Secretaria…"
      :error="errores.nombre"
    />
    <CampoTexto
      v-model="edicion.descripcion"
      etiqueta="Funciones"
      multilinea
      :longitud-maxima="300"
      contar
      ayuda="Opcional. Sirve para el contrato de trabajo."
      :error="errores.descripcion"
    />
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoSelector
        v-if="departamentos.length"
        v-model="edicion.departamentoId"
        etiqueta="Departamento"
        :opciones="opcionesDeDepartamento"
        :error="errores.departamentoId"
      />
      <CampoSelector
        v-model="edicion.actividad"
        etiqueta="Actividad (para el salario mínimo)"
        requerido
        texto-vacio="Elija la actividad"
        :opciones="opcionesPorNombre(OPCIONES_DE_ACTIVIDAD)"
        :error="errores.actividad"
      />
      <CampoSelector
        v-model="edicion.claseDeTrabajo"
        etiqueta="Clase de trabajo"
        requerido
        texto-vacio="Elija la clase"
        :opciones="opcionesPorNombre(OPCIONES_DE_CLASE)"
        :error="errores.claseDeTrabajo"
      />
      <CampoSelector
        v-model="edicion.naturalezaDeLaLabor"
        etiqueta="Naturaleza de la labor"
        requerido
        texto-vacio="Elija si es permanente o temporal"
        :opciones="opcionesPorNombre(OPCIONES_DE_NATURALEZA)"
        :error="errores.naturalezaDeLaLabor"
      />
      <CampoSelector
        v-model="edicion.destinoDelCosto"
        etiqueta="Destino del costo"
        requerido
        :opciones="opcionesPorNombre(OPCIONES_DE_DESTINO)"
        :error="errores.destinoDelCosto"
      />
    </div>
    <p class="text-xs text-tierra-600 dark:text-tierra-300">
      La naturaleza de la labor (permanente o temporal) decide qué contrato se propone al contratar a quien ocupe el
      puesto.
    </p>
  </div>
</template>
