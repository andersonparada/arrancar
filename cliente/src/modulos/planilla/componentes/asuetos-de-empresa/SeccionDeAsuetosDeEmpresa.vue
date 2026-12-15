<script setup lang="ts">
import { CalendarHeart, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDeAsuetoDeEmpresa } from '../../composables/asuetos-de-empresa/detalles-de-asueto-de-empresa';
import { usarAsuetosDeEmpresa } from '../../composables/asuetos-de-empresa/usar-asuetos-de-empresa';
import { VENTANAS_PLANILLA } from '../../textos';
import VentanaDeAsuetoDeEmpresa from './VentanaDeAsuetoDeEmpresa.vue';

/** Los asuetos de la empresa, dentro de Datos patronales; solo se monta con el permiso de verlas. */
const ventana = VENTANAS_PLANILLA.asuetosDeEmpresa;
const PERMISOS_DE_INTERCAMBIO = {
  importar: 'planilla.asuetos-de-empresa.importar',
  exportar: 'planilla.asuetos-de-empresa.exportar',
};
const asuetos = usarAsuetosDeEmpresa();
</script>

<template>
  <section class="space-y-3" aria-labelledby="titulo-asuetos-de-empresa">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div class="min-w-0 flex-1 basis-64">
        <h2 id="titulo-asuetos-de-empresa" class="text-lg font-semibold">{{ ventana.titulo }}</h2>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ ventana.descripcion }}</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <AccionesDeIntercambio
          :permisos="PERMISOS_DE_INTERCAMBIO"
          @exportar="asuetos.intercambio.exportar"
          @importar="asuetos.intercambio.abrir"
        />
        <BotonBase v-permiso="'planilla.asuetos-de-empresa.crear'" :icono="Plus" @click="asuetos.abrir()">
          {{ ventana.nuevo }}
        </BotonBase>
      </div>
    </div>

    <p v-if="asuetos.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!asuetos.registros.value.length"
      :icono="CalendarHeart"
      titulo="Todavía no hay asuetos de la empresa"
      descripcion="Registre los días que la empresa concede además de los de ley (por ejemplo, el día del trabajador de la finca) para que la planilla los pague como asueto."
    />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="asueto in asuetos.registros.value" :key="asueto.id">
        <TarjetaDeRegistro
          :titulo="asueto.nombre"
          :detalles="detallesDeAsuetoDeEmpresa(asueto)"
          permiso="planilla.asuetos-de-empresa.editar"
          permiso-eliminar="planilla.asuetos-de-empresa.eliminar"
          :inactivo="!asueto.activo"
          eliminable
          @editar="asuetos.abrir(asueto)"
          @eliminar="asuetos.eliminar(asueto)"
        />
      </li>
    </ul>

    <VentanaDeAsuetoDeEmpresa
      v-model="asuetos.edicion.value"
      :errores="asuetos.errores.value"
      :enviando="asuetos.enviando.value"
      :localidades="asuetos.opcionesDeLocalidad.value"
      :puede-elegir-localidad="asuetos.puedeElegirLocalidad.value"
      @cerrar="asuetos.edicion.value.abierta = false"
      @guardar="asuetos.guardar"
    />
    <VentanaDeImportacion
      :estado="asuetos.intercambio.estado"
      titulo="Importar asuetos de la empresa"
      @elegir="asuetos.intercambio.elegir"
      @plantilla="asuetos.intercambio.bajarPlantilla"
      @importar="asuetos.intercambio.importar"
      @cerrar="asuetos.intercambio.cerrar"
    />
  </section>
</template>
