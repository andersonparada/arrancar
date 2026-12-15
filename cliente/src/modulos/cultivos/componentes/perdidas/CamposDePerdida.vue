<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeCausa, opcionesDeSoporte } from '../../composables/perdidas/opciones-de-perdida';
import type { usarRegistroDePerdida } from '../../composables/perdidas/usar-registro-de-perdida';
import { hoyEnIso } from '../../composables/siembra/fechas';
import ParcelasAfectadas from './ParcelasAfectadas.vue';

/** Los campos de una pérdida, en una columna y en el orden en que se piensan: ciclo, fecha, causa, parcelas, cuánto, soporte. */
const props = defineProps<{ registro: ReturnType<typeof usarRegistroDePerdida> }>();
const { edicion, errores } = props.registro;
const hoy = hoyEnIso();
const causas = opcionesDeCausa();
const soportes = opcionesDeSoporte();
const modos = [
  { valor: 'porcentaje' as const, texto: 'Un porcentaje del costo del ciclo' },
  { valor: 'monto' as const, texto: 'Un monto en quetzales' },
];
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
    <CampoSelector v-model="edicion.causa" etiqueta="Causa" :opciones="causas" :error="errores.causa" requerido />
    <CampoTexto
      v-model="edicion.detalle"
      :etiqueta="edicion.causa === 'otra' ? 'Qué pasó' : 'Qué pasó (opcional)'"
      multilinea
      contar
      :longitud-maxima="300"
      :requerido="edicion.causa === 'otra'"
      :error="errores.detalle"
    />
    <ParcelasAfectadas
      v-model="edicion.parcelas"
      :unidad="edicion.areaUnidad"
      :hay-ciclo="!!edicion.cicloId"
      :sin-permiso="registro.sinPermisoParaParcelas"
      :errores="errores"
    />
    <CampoSelector
      v-if="registro.puedeEscribirMonto"
      v-model="edicion.modo"
      etiqueta="Cómo dice cuánto se perdió"
      :opciones="modos"
    />
    <CampoTexto
      v-if="edicion.modo === 'porcentaje'"
      v-model="edicion.porcentaje"
      etiqueta="Porcentaje perdido (%)"
      modo-de-entrada="decimal"
      requerido
      ayuda="Del costo que el ciclo tiene en proceso. Por ejemplo, 30 si se perdió casi un tercio."
      :error="errores.porcentaje"
    />
    <CampoTexto
      v-else
      v-model="edicion.monto"
      etiqueta="Monto perdido"
      modo-de-entrada="decimal"
      requerido
      :error="errores.monto"
    />
    <CampoSelector v-model="edicion.soporte" etiqueta="Qué respaldo tiene" :opciones="soportes" />
    <CampoTexto
      v-if="edicion.soporte !== 'ninguno'"
      v-model="edicion.referenciaDelSoporte"
      etiqueta="Número o referencia del documento"
      :longitud-maxima="120"
      :error="errores.referenciaDelSoporte"
    />
  </div>
</template>
