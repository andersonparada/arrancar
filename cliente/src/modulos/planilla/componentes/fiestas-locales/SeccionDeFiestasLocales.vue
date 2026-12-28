<script setup lang="ts">
import { PartyPopper, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDeFiestaLocal } from '../../composables/fiestas-locales/detalles-de-fiesta-local';
import { usarFiestasLocales } from '../../composables/fiestas-locales/usar-fiestas-locales';
import { VENTANAS_PLANILLA } from '../../textos';
import VentanaDeFiestaLocal from './VentanaDeFiestaLocal.vue';

/** Las fiestas locales de la empresa, dentro de Datos patronales; solo se monta con el permiso de verlas. */
const ventana = VENTANAS_PLANILLA.fiestasLocales;
const PERMISOS_DE_INTERCAMBIO = {
  importar: 'planilla.fiestas-locales.importar',
  exportar: 'planilla.fiestas-locales.exportar',
};
const fiestas = usarFiestasLocales();
</script>

<template>
  <section class="space-y-3" aria-labelledby="titulo-fiestas-locales">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div class="min-w-0 flex-1 basis-64">
        <h2 id="titulo-fiestas-locales" class="text-lg font-semibold">{{ ventana.titulo }}</h2>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ ventana.descripcion }}</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <AccionesDeIntercambio
          :permisos="PERMISOS_DE_INTERCAMBIO"
          @exportar="fiestas.intercambio.exportar"
          @importar="fiestas.intercambio.abrir"
        />
        <BotonBase v-permiso="'planilla.fiestas-locales.crear'" :icono="Plus" @click="fiestas.abrir()">
          {{ ventana.nueva }}
        </BotonBase>
      </div>
    </div>

    <p v-if="fiestas.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!fiestas.registros.value.length"
      :icono="PartyPopper"
      titulo="Todavía no hay fiestas locales"
      descripcion="Registre la feria o fiesta de cada localidad para que la planilla la pague como asueto."
    />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="fiesta in fiestas.registros.value" :key="fiesta.id">
        <TarjetaDeRegistro
          :titulo="fiesta.nombre"
          :detalles="detallesDeFiestaLocal(fiesta)"
          permiso="planilla.fiestas-locales.editar"
          permiso-eliminar="planilla.fiestas-locales.eliminar"
          :inactivo="!fiesta.activo"
          eliminable
          @editar="fiestas.abrir(fiesta)"
          @eliminar="fiestas.eliminar(fiesta)"
        />
      </li>
    </ul>

    <VentanaDeFiestaLocal
      v-model="fiestas.edicion.value"
      :errores="fiestas.errores.value"
      :enviando="fiestas.enviando.value"
      :localidades="fiestas.opcionesDeLocalidad.value"
      :puede-elegir-localidad="fiestas.puedeElegirLocalidad.value"
      :aviso="fiestas.aviso.value"
      @cerrar="fiestas.edicion.value.abierta = false"
      @guardar="fiestas.guardar"
    />
    <VentanaDeImportacion
      :estado="fiestas.intercambio.estado"
      titulo="Importar fiestas locales"
      @elegir="fiestas.intercambio.elegir"
      @plantilla="fiestas.intercambio.bajarPlantilla"
      @importar="fiestas.intercambio.importar"
      @cerrar="fiestas.intercambio.cerrar"
    />
  </section>
</template>
