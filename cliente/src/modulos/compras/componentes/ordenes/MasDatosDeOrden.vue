<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { FormularioDeOrden } from '../../composables/ordenes/edicion-de-orden';
import type { Nombrado, OpcionesDeOrden } from '../../servicios/ordenes.api';

const props = defineProps<{ opciones: OpcionesDeOrden; errores: Record<string, string> }>();
const orden = defineModel<FormularioDeOrden>({ required: true });

const conNinguno = (lista: Nombrado[], ninguno: string) => [
  { valor: '', texto: ninguno },
  ...lista.map((r) => ({ valor: r.id, texto: r.nombre })),
];
const localidades = computed(() => conNinguno(props.opciones.localidades, 'Para toda la empresa'));
const departamentos = computed(() => conNinguno(props.opciones.departamentos, 'Sin departamento'));
const monedas = computed(() => ['GTQ', ...props.opciones.monedas].map((m) => ({ valor: m, texto: m })));
</script>

<template>
  <details class="rounded-2xl bg-white p-4 ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700">
    <summary class="cursor-pointer text-sm font-medium">Más datos: fecha, condiciones, observaciones</summary>
    <div class="mt-4 flex flex-col gap-3">
      <CampoTexto v-model="orden.fecha" etiqueta="Fecha de la orden" tipo="date" requerido :error="errores.fecha" />
      <CampoSelector
        v-if="!opciones.localidadObligatoria && opciones.localidades.length"
        v-model="orden.localidadId"
        etiqueta="Localidad"
        :opciones="localidades"
      />
      <CampoSelector
        v-if="opciones.departamentos.length"
        v-model="orden.departamentoId"
        etiqueta="Departamento"
        :opciones="departamentos"
      />
      <CampoSelector v-if="opciones.monedas.length" v-model="orden.moneda" etiqueta="Moneda" :opciones="monedas" />
      <CampoTexto
        v-if="orden.moneda !== 'GTQ'"
        v-model="orden.tipoDeCambioPactado"
        etiqueta="Tipo de cambio acordado"
        modo-de-entrada="decimal"
        :error="errores.tipoDeCambioPactado"
      />
      <CampoTexto
        v-model="orden.condiciones"
        etiqueta="Condiciones"
        multilinea
        :longitud-maxima="500"
        ayuda="Por ejemplo: puesto en la finca, pago a 30 días."
        :error="errores.condiciones"
      />
      <CampoTexto
        v-model="orden.observaciones"
        etiqueta="Observaciones para el proveedor"
        multilinea
        :longitud-maxima="500"
        :error="errores.observaciones"
      />
    </div>
  </details>
</template>
