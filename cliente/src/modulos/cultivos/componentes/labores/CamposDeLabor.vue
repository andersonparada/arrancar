<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { RouterLink } from 'vue-router';
import { formatearCantidad } from '@/modulos/core/utilidades/formato';
import type { usarRegistroDeLabor } from '../../composables/labores/usar-registro-de-labor';
import { hoyEnIso } from '../../composables/siembra/fechas';
import DetalleDeTrabajadores from './DetalleDeTrabajadores.vue';
import FichasDeLabor from './FichasDeLabor.vue';
import MasDatosDeLabor from './MasDatosDeLabor.vue';
import SelectorDeJornales from './SelectorDeJornales.vue';

/** Los campos de una labor, en una columna y en el orden en que se piensan: ciclo, fecha, labor, jornales. */
const props = defineProps<{ registro: ReturnType<typeof usarRegistroDeLabor> }>();
const { edicion, errores, jornales, conIgss, enElDia } = props.registro;
const hoy = hoyEnIso();
</script>

<template>
  <div class="space-y-5">
    <CampoSelector
      v-model="edicion.cicloId"
      etiqueta="Ciclo"
      :opciones="registro.opcionesDeCiclos.value"
      :error="errores.cicloId"
      requerido
    />
    <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" :maximo="hoy" requerido :error="errores.fecha" />
    <FichasDeLabor
      v-model="edicion.tipoDeLaborId"
      :fichas="registro.fichas.value"
      :todas="registro.tipos.value"
      :error="errores.tipoDeLaborId"
    />
    <CampoSelector
      v-if="registro.opcionesDeParcelas.value.length > 2"
      v-model="edicion.parcelaId"
      etiqueta="Parcela"
      :opciones="registro.opcionesDeParcelas.value"
      :error="errores.parcelaId"
    />

    <p v-if="enElDia" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">
      Los jornales de esa fecha se anotan en «El día de la cuadrilla».
      <RouterLink v-if="registro.puedeAbrirElDia" :to="{ name: 'planilla.dia' }" class="underline">
        Abrir El día de la cuadrilla
      </RouterLink>
      Aquí puede anotar la máquina y el área trabajada.
    </p>
    <fieldset v-else class="space-y-4">
      <legend class="mb-2 text-sm font-medium text-tierra-700 dark:text-tierra-200">Jornales</legend>
      <CampoInterruptor
        v-if="registro.puedeDetallar"
        :model-value="edicion.conDetalle"
        etiqueta="Anotar cada trabajador"
        descripcion="Elija a los jornaleros: se ve quién está en el IGSS."
        @update:model-value="registro.alCambiarElDetalle"
      />
      <DetalleDeTrabajadores
        v-if="edicion.conDetalle"
        v-model="edicion.trabajadores"
        :jornaleros="registro.jornaleros.value"
        :sin-igss="registro.sinIgss.value"
        :puede-registrar="registro.puedeRegistrarJornaleros"
        @agregar="registro.agregarTrabajador"
        @quitar="registro.quitarTrabajador"
      />
      <template v-else>
        <SelectorDeJornales v-model="edicion.jornales" etiqueta="Jornales de la labor" :error="errores.jornales" />
        <SelectorDeJornales
          v-model="edicion.jornalesConIgss"
          etiqueta="De ellos, jornales en el IGSS"
          ayuda="Cuántos de esos jornales son de trabajadores afiliados al IGSS."
          :error="errores.jornalesConIgss"
        />
      </template>
      <p class="text-sm font-medium" aria-live="polite">
        <template v-if="registro.porRevisar.value">Total: hay cifras por revisar.</template>
        <template v-else>
          Total: {{ formatearCantidad(jornales) }} jornales, {{ formatearCantidad(conIgss) }} en el IGSS.
        </template>
      </p>
    </fieldset>

    <MasDatosDeLabor
      v-model="edicion"
      :errores="errores"
      :maquinas="registro.puedeElegirMaquina ? registro.opcionesDeMaquinas.value : null"
      :puede-cambiar-tarifa="registro.puedeCambiarTarifa && !enElDia"
    />
  </div>
</template>
