<script setup lang="ts">
import { TrendingDown } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FiltrosDeCargos from '../componentes/cargos/FiltrosDeCargos.vue';
import TarjetasDeCargos from '../componentes/cargos/TarjetasDeCargos.vue';
import VentanaDeAnulacionDeCargo from '../componentes/cargos/VentanaDeAnulacionDeCargo.vue';
import VentanaDeCargar from '../componentes/cargos/VentanaDeCargar.vue';
import { textoDeOpcion } from '../composables/asignaciones/opciones-de-asignacion';
import { usarCargos } from '../composables/cargos/usar-cargos';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.cargosDeDepreciacion;
const cargos = usarCargos();
const { filtros, carga, anulacion } = cargos;
const localidadDe = (id: string) => textoDeOpcion(carga.opcionesDeLocalidad.value, id);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase v-permiso="'cultivos.cargos-por-depreciacion.crear'" :icono="TrendingDown" @click="carga.abrir">
        Cargar depreciación del mes
      </BotonBase>
    </EncabezadoPagina>
    <FiltrosDeCargos
      v-model="filtros"
      :localidades="cargos.opcionesDeLocalidad.value"
      :hay-filtros="cargos.hayFiltros.value"
      @limpiar="cargos.limpiar"
    />
    <TarjetasDeCargos
      :cargos="cargos.registros.value"
      :cargando="cargos.cargando.value"
      :hay-filtros="cargos.hayFiltros.value"
      :localidad-de="localidadDe"
      @anular="anulacion.abrir"
    />
    <VentanaDeCargar
      v-model="carga.edicion.value"
      :errores="carga.errores.value"
      :enviando="carga.enviando.value"
      :calculando="carga.calculando.value"
      :falta="carga.falta.value"
      :resumen="carga.resumen.value"
      :propuesta="carga.propuesta.value"
      :localidades="carga.opcionesDeLocalidad.value"
      :rubros="carga.opcionesDeRubro.value"
      :ciclos="carga.opcionesDeCiclo.value"
      @cerrar="carga.cerrar"
      @cargar="carga.guardar"
    />
    <VentanaDeAnulacionDeCargo
      v-model="anulacion.edicion.value"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      :resumen="anulacion.resumen()"
      @cerrar="anulacion.cerrar"
      @anular="anulacion.guardar"
    />
  </div>
</template>
