<script setup lang="ts">
import { ListChecks } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FiltrosDeBandeja from '../componentes/asignaciones/FiltrosDeBandeja.vue';
import TarjetasDeBandeja from '../componentes/asignaciones/TarjetasDeBandeja.vue';
import VentanaDeAsignar from '../componentes/asignaciones/VentanaDeAsignar.vue';
import VentanaDeYaContado from '../componentes/ya-contado/VentanaDeYaContado.vue';
import { usarAsignarCostos } from '../composables/asignaciones/usar-asignar-costos';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.asignarCostos;
const router = useRouter();
const { bandeja, asignacion, yaContado } = usarAsignarCostos();
const { filtros, busqueda, datos, lineas, movimientos, cargando, fallo, hayFiltros } = bandeja;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase
        v-permiso="'cultivos.asignaciones.ver'"
        variante="secundario"
        :icono="ListChecks"
        @click="router.push({ name: 'cultivos.asignaciones' })"
      >
        {{ VENTANAS_CULTIVOS.asignaciones.titulo }}
      </BotonBase>
    </EncabezadoPagina>
    <FiltrosDeBandeja
      v-model:filtros="filtros"
      v-model:busqueda="busqueda"
      :hay-filtros="hayFiltros"
      @limpiar="bandeja.limpiar"
    />
    <TarjetasDeBandeja
      :lineas="lineas"
      :movimientos="movimientos"
      :ofrece="datos.ofrece"
      :cargando="cargando"
      :fallo="fallo"
      :hay-filtros="hayFiltros"
      @asignar="asignacion.abrir"
      @contar="yaContado.abrir"
      @reintentar="bandeja.cargar"
    />
    <VentanaDeAsignar
      v-model="asignacion.edicion.value"
      :errores="asignacion.errores.value"
      :enviando="asignacion.enviando.value"
      :falta="asignacion.falta.value"
      :resumen="asignacion.resumen.value"
      :aviso-sin-factura="datos.avisoSinFactura"
      :ciclos="asignacion.opcionesDeCiclo.value"
      :localidades="asignacion.opcionesDeLocalidad.value"
      :rubros="asignacion.opcionesDeRubro.value"
      @cerrar="asignacion.cerrar"
      @asignar="asignacion.guardar"
    />
    <VentanaDeYaContado
      v-model="yaContado.edicion.value"
      :errores="yaContado.errores.value"
      :enviando="yaContado.enviando.value"
      @cerrar="yaContado.cerrar"
      @guardar="yaContado.guardar"
    />
  </div>
</template>
