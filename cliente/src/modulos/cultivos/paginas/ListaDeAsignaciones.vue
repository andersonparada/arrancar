<script setup lang="ts">
import { Inbox } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import { cumpleModulos } from '@/modulos/core/acceso/requisito-de-modulos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetasDeAsignaciones from '../componentes/asignaciones/TarjetasDeAsignaciones.vue';
import VentanaDeAnulacionDeAsignacion from '../componentes/asignaciones/VentanaDeAnulacionDeAsignacion.vue';
import FiltrosDeLaboresDeCampo from '../componentes/labores/FiltrosDeLaboresDeCampo.vue';
import ListaDeYaContadas from '../componentes/ya-contado/ListaDeYaContadas.vue';
import { CON_COSTOS_POR_ASIGNAR } from '../composables/asignaciones/detalles-de-asignacion';
import { usarAsignaciones } from '../composables/asignaciones/usar-asignaciones';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.asignaciones;
const asignaciones = usarAsignaciones();
const { filtros, anulacion } = asignaciones;
const router = useRouter();
const hayPorAsignar = cumpleModulos(CON_COSTOS_POR_ASIGNAR, usarSesion().moduloActivo);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase
        v-if="hayPorAsignar"
        v-permiso="'cultivos.asignaciones.crear'"
        :icono="Inbox"
        @click="router.push({ name: 'cultivos.asignar-costos' })"
      >
        {{ VENTANAS_CULTIVOS.asignarCostos.titulo }}
      </BotonBase>
    </EncabezadoPagina>
    <FiltrosDeLaboresDeCampo
      v-model="filtros"
      etiqueta="Filtrar asignaciones"
      :ciclos="asignaciones.opcionesDeCiclo.value"
      :localidades="asignaciones.opcionesDeLocalidad.value"
      :hay-filtros="asignaciones.hayFiltros.value"
      @limpiar="asignaciones.limpiar"
    />
    <TarjetasDeAsignaciones
      :asignaciones="asignaciones.registros.value"
      :cargando="asignaciones.cargando.value"
      :hay-filtros="asignaciones.hayFiltros.value"
      @anular="anulacion.abrir"
    />
    <ListaDeYaContadas
      v-if="asignaciones.contadas"
      class="mt-6"
      :contadas="asignaciones.contadas"
      titulo="Ya contado en el saldo inicial"
    />
    <VentanaDeAnulacionDeAsignacion
      v-model="anulacion.edicion.value"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      :resumen="anulacion.resumen()"
      @cerrar="anulacion.cerrar"
      @anular="anulacion.guardar"
    />
  </div>
</template>
