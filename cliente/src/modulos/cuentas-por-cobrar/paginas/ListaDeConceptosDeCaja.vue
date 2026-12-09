<script setup lang="ts">
import { Inbox, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeConceptoDeCaja from '../componentes/conceptos-de-caja/VentanaDeConceptoDeCaja.vue';
import { detallesDeConceptoDeCaja } from '../composables/conceptos-de-caja/detalles-de-concepto-de-caja';
import { usarEliminacionDeConceptoDeCaja } from '../composables/conceptos-de-caja/usar-eliminacion-de-concepto-de-caja';
import { usarConceptosDeCaja } from '../composables/conceptos-de-caja/usar-conceptos-de-caja';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const ventana = VENTANAS_CUENTAS_POR_COBRAR.conceptosDeCaja;
const PERMISOS_DE_INTERCAMBIO = {
  importar: 'cuentas-por-cobrar.conceptos-de-caja.importar',
  exportar: 'cuentas-por-cobrar.conceptos-de-caja.exportar',
};
const { registros, cargando, cargar, intercambio, edicion, enviando, errores, abrir, guardar } = usarConceptosDeCaja();
const { eliminar } = usarEliminacionDeConceptoDeCaja(cargar);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase v-permiso="'cuentas-por-cobrar.conceptos-de-caja.crear'" :icono="Plus" @click="abrir()">{{
        ventana.nuevo
      }}</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      titulo="Todavía no hay conceptos de caja"
      descripcion="Un concepto dice para qué entra o sale efectivo de la caja, por ejemplo compras menores o servicios."
    >
      <BotonBase v-permiso="'cuentas-por-cobrar.conceptos-de-caja.crear'" :icono="Plus" @click="abrir()">{{
        ventana.nuevo
      }}</BotonBase>
    </EstadoVacio>
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="String(registro.nombre)"
          :detalles="detallesDeConceptoDeCaja(registro)"
          permiso="cuentas-por-cobrar.conceptos-de-caja.editar"
          permiso-eliminar="cuentas-por-cobrar.conceptos-de-caja.eliminar"
          :eliminable="true"
          :inactivo="!registro.activo"
          @editar="abrir(registro)"
          @eliminar="eliminar(registro)"
        />
      </li>
    </ul>

    <VentanaDeConceptoDeCaja
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar conceptos de caja"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
