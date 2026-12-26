<script setup lang="ts">
import { Clock, Inbox, Plus, SearchX } from 'lucide-vue-next';
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import HorarioCorto from '../componentes/horarios/HorarioCorto.vue';
import FiltrosDeCuadrillas from '../componentes/cuadrillas/FiltrosDeCuadrillas.vue';
import { detallesDeLaTarjetaDeCuadrilla } from '../composables/cuadrillas/detalles-de-cuadrilla';
import { usarCuadrillas } from '../composables/cuadrillas/usar-cuadrillas';
import { vacioDeCuadrillas, veTodasLasCuadrillas } from '../composables/cuadrillas/vacio-de-cuadrillas';
import { VENTANAS_PLANILLA } from '../textos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';

const ventana = VENTANAS_PLANILLA.cuadrillas;
const conHorario = ref(false);
const PERMISOS_DE_INTERCAMBIO = {
  importar: 'planilla.cuadrillas.importar',
  exportar: 'planilla.cuadrillas.exportar',
};
const router = useRouter();
const { registros, visibles, filtros, cargando, intercambio, verMontos } = usarCuadrillas();
const insignia = (cerrada: boolean, avisos: string[]) => {
  if (cerrada) return 'Cerrada';
  return avisos.length ? 'Revisar' : undefined;
};
const { puede } = usarSesion();
const puedeCrear = puede('planilla.cuadrillas.crear');
const veTodas = veTodasLasCuadrillas(puede);
const vacio = vacioDeCuadrillas(
  veTodas,
  'Una cuadrilla es un grupo de personas que trabaja junto (cosecha, carga, construcción, limpieza…). Créela con «Nueva cuadrilla» y después anote sus jornadas.',
);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        v-if="verMontos"
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase
        v-permiso="'planilla.horarios-cortos.ver'"
        variante="secundario"
        :icono="Clock"
        :aria-expanded="conHorario"
        @click="conHorario = !conHorario"
      >
        Horario de la empresa
      </BotonBase>
      <BotonBase
        v-permiso="'planilla.cuadrillas.crear'"
        :icono="Plus"
        @click="router.push({ name: 'planilla.cuadrillas.nueva' })"
      >
        {{ ventana.nueva }}
      </BotonBase>
    </EncabezadoPagina>
    <HorarioCorto v-if="conHorario" class="mb-4" :cuadrilla-id="null" />

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      v-bind="vacio"
      :accion="puedeCrear ? ventana.nueva : undefined"
      @accion="router.push({ name: 'planilla.cuadrillas.nueva' })"
    />
    <template v-else>
      <FiltrosDeCuadrillas v-model="filtros" />
      <EstadoVacio
        v-if="!visibles.length"
        :icono="SearchX"
        titulo="Ninguna cuadrilla coincide"
        descripcion="Pruebe con otro texto, otra clase o active «Ver cerradas»."
      />
      <ul v-else class="grid gap-3 md:grid-cols-2" aria-live="polite">
        <li v-for="cuadrilla in visibles" :key="cuadrilla.id">
          <TarjetaDeRegistro
            :titulo="cuadrilla.nombre"
            :detalles="detallesDeLaTarjetaDeCuadrilla(cuadrilla)"
            permiso="planilla.cuadrillas.editar"
            :insignia="insignia(cuadrilla.estado === 'cerrada', cuadrilla.avisos)"
            :destino="{ name: 'planilla.cuadrillas.ficha', params: { cuadrillaId: cuadrilla.id } }"
          />
        </li>
      </ul>
    </template>

    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar cuadrillas"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
