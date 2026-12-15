<script setup lang="ts">
import { Split } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FiltrosDeRepartos from '../componentes/repartos/FiltrosDeRepartos.vue';
import TarjetasDeRepartos from '../componentes/repartos/TarjetasDeRepartos.vue';
import VentanaDeAnulacionDeReparto from '../componentes/repartos/VentanaDeAnulacionDeReparto.vue';
import VentanaDeRepartir from '../componentes/repartos/VentanaDeRepartir.vue';
import { textoDeOpcion } from '../composables/asignaciones/opciones-de-asignacion';
import { usarRepartos } from '../composables/repartos/usar-repartos';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.repartos;
const repartos = usarRepartos();
const { filtros, reparto, anulacion } = repartos;
const localidadDe = (id: string) => textoDeOpcion(reparto.opcionesDeLocalidad.value, id);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase v-permiso="'cultivos.repartos.crear'" :icono="Split" @click="reparto.abrir">
        Repartir la bolsa
      </BotonBase>
    </EncabezadoPagina>
    <FiltrosDeRepartos
      v-model="filtros"
      :localidades="repartos.opcionesDeLocalidad.value"
      :hay-filtros="repartos.hayFiltros.value"
      @limpiar="repartos.limpiar"
    />
    <TarjetasDeRepartos
      :repartos="repartos.registros.value"
      :cargando="repartos.cargando.value"
      :hay-filtros="repartos.hayFiltros.value"
      :localidad-de="localidadDe"
      @anular="anulacion.abrir"
    />
    <VentanaDeRepartir
      v-model="reparto.edicion.value"
      :errores="reparto.errores.value"
      :enviando="reparto.enviando.value"
      :calculando="reparto.calculando.value"
      :falta="reparto.falta.value"
      :resumen="reparto.resumen.value"
      :propuesta="reparto.propuesta.value"
      :localidades="reparto.opcionesDeLocalidad.value"
      :rubros="reparto.opcionesDeRubro.value"
      @cerrar="reparto.cerrar"
      @repartir="reparto.guardar"
    />
    <VentanaDeAnulacionDeReparto
      v-model="anulacion.edicion.value"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      :resumen="anulacion.resumen()"
      @cerrar="anulacion.cerrar"
      @anular="anulacion.guardar"
    />
  </div>
</template>
