<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeMetodo } from '../../composables/cosechas/opciones-de-cosecha';
import type { usarRegistroDeCosecha } from '../../composables/cosechas/usar-registro-de-cosecha';
import { hoyEnIso } from '../../composables/siembra/fechas';
import AvisoDeCicloCerrado from './AvisoDeCicloCerrado.vue';
import RenglonesDeCosecha from './RenglonesDeCosecha.vue';

/** Los campos de una cosecha, en una columna y en el orden en que se piensan: ciclo, fecha, bodega, productos. */
const props = defineProps<{ registro: ReturnType<typeof usarRegistroDeCosecha> }>();
const { edicion, errores } = props.registro;
const hoy = hoyEnIso();
const metodos = opcionesDeMetodo();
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
    <CampoSelector
      v-model="edicion.bodegaId"
      etiqueta="Bodega en la que entra"
      :opciones="registro.opcionesDeBodegas.value"
      :error="errores.bodegaId"
      requerido
    />
    <RenglonesDeCosecha
      v-model="edicion.renglones"
      :productos="registro.opcionesDeProductos.value"
      :metodos="metodos"
      :vistas="registro.vistas.value"
      :errores="errores"
      :hay-ciclo="!!edicion.cicloId"
      :sin-permiso="registro.sinPermisoParaProductos"
      @agregar-producto="registro.agregarProducto"
      @agregar-calidad="registro.agregarCalidad"
      @quitar="registro.quitarRenglon"
    />
    <AvisoDeCicloCerrado v-if="registro.subproductoConCicloCerrado.value" />
    <CampoTexto
      v-model="edicion.observaciones"
      etiqueta="Observaciones"
      multilinea
      contar
      :longitud-maxima="300"
      :error="errores.observaciones"
    />
  </div>
</template>
