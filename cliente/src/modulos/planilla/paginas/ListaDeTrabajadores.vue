<script setup lang="ts">
import { Inbox, Plus, SearchX, UserRoundMinus, UserRoundPlus } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import FiltrosDeTrabajadores from '../componentes/trabajadores/FiltrosDeTrabajadores.vue';
import { detallesDeLaTarjeta } from '../composables/trabajadores/detalles-de-trabajador';
import { usarTrabajadores } from '../composables/trabajadores/usar-trabajadores';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.trabajadores;
const router = useRouter();
const { registros, visibles, filtros, cargando, incompletos, intercambio, verMontos } = usarTrabajadores();
const permisosDeExcel = {
  importar: 'planilla.trabajadores.importar',
  ...(verMontos ? { exportar: 'planilla.trabajadores.exportar' } : {}),
};
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        :permisos="permisosDeExcel"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase
        v-permiso="'planilla.trabajadores.editar'"
        variante="secundario"
        :icono="UserRoundMinus"
        @click="router.push({ name: 'planilla.trabajadores.terminar-temporada' })"
      >
        {{ ventana.terminarTemporada }}
      </BotonBase>
      <BotonBase
        v-permiso="'planilla.trabajadores.crear'"
        variante="secundario"
        :icono="UserRoundPlus"
        @click="router.push({ name: 'planilla.trabajadores.alta-rapida' })"
      >
        {{ ventana.altaRapida }}
      </BotonBase>
      <BotonBase
        v-permiso="'planilla.trabajadores.crear'"
        :icono="Plus"
        @click="router.push({ name: 'planilla.trabajadores.nuevo' })"
      >
        {{ ventana.nuevo }}
      </BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length && !filtros.soloIncompletos"
      :icono="Inbox"
      titulo="Todavía no hay trabajadores"
      descripcion="Registre a una persona con «Nuevo trabajador», o a varias a la vez con «Alta rápida» (solo piden nombre, sexo y vecindad). Antes tenga listos un puesto, un grupo de pago y la localidad."
    />
    <template v-else>
      <FiltrosDeTrabajadores v-model="filtros" />
      <p
        v-if="incompletos && !filtros.soloIncompletos"
        class="mb-4 rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
        role="status"
      >
        {{ incompletos === 1 ? '1 persona tiene' : `${incompletos} personas tienen` }} datos por completar.
        <button type="button" class="font-medium underline" @click="filtros.soloIncompletos = true">
          Ver solo esas
        </button>
      </p>
      <EstadoVacio
        v-if="!visibles.length"
        :icono="SearchX"
        :titulo="filtros.soloIncompletos ? 'Nadie tiene datos por completar' : 'Ningún trabajador coincide'"
        descripcion="Pruebe con otro texto o cambie el estado."
      />
      <ul v-else class="grid gap-3 md:grid-cols-2" aria-live="polite">
        <li v-for="trabajador in visibles" :key="trabajador.id">
          <TarjetaDeRegistro
            :titulo="trabajador.nombre"
            :detalles="detallesDeLaTarjeta(trabajador)"
            permiso="planilla.trabajadores.editar"
            :inactivo="!trabajador.activo"
            :insignia="trabajador.datosIncompletos ? 'Datos incompletos' : undefined"
            :destino="{ name: 'planilla.trabajadores.ficha', params: { trabajadorId: trabajador.id } }"
          />
        </li>
      </ul>
    </template>

    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar trabajadores"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
