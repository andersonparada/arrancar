<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { AVISO_SIN_BODEGAS, opcionesDeMetodo } from '../../composables/cosechas/opciones-de-cosecha';
import type { usarRegistroDeCosecha } from '../../composables/cosechas/usar-registro-de-cosecha';
import { hoyEnIso } from '../../composables/siembra/fechas';
import CicloCerradoEnCosecha from './CicloCerradoEnCosecha.vue';
import ParcelaDeCosecha from './ParcelaDeCosecha.vue';
import RenglonesDeCosecha from './RenglonesDeCosecha.vue';

/** Los campos de una cosecha, en una columna y en el orden en que se piensan: ciclo, parcela, fecha, bodega, productos. */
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
    <p v-if="registro.notaDelCiclo.value" class="-mt-3 text-sm text-amber-800 dark:text-amber-300" role="note">
      {{ registro.notaDelCiclo.value }}
    </p>
    <CicloCerradoEnCosecha :forzar="registro.subproductoConCicloCerrado.value" />
    <ParcelaDeCosecha v-model="edicion.parcelaId" :campo="registro.campoDeParcela.value" :error="errores.parcelaId" />
    <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" :maximo="hoy" requerido :error="errores.fecha" />
    <CampoSelector
      v-model="edicion.bodegaId"
      etiqueta="Bodega en la que entra"
      :opciones="registro.opcionesDeBodegas.value"
      :error="errores.bodegaId"
      requerido
    />
    <p v-if="registro.sinBodegas.value" class="-mt-3 text-sm text-red-700 dark:text-red-400" role="alert">
      {{ AVISO_SIN_BODEGAS }}
    </p>
    <RenglonesDeCosecha
      v-model="edicion.renglones"
      :productos="registro.opcionesDeProductos.value"
      :metodos="metodos"
      :vistas="registro.vistas.value"
      :errores="errores"
      :hay-ciclo="!!edicion.cicloId"
      @agregar-producto="registro.agregarProducto"
      @agregar-calidad="registro.agregarCalidad"
      @quitar="registro.quitarRenglon"
    />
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
