<script setup lang="ts">
import { Inbox, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeMedioDePago from '../componentes/medios-de-pago/VentanaDeMedioDePago.vue';
import { detallesDeMedioDePago } from '../composables/medios-de-pago/detalles-de-medio-de-pago';
import { usarEliminacionDeMedioDePago } from '../composables/medios-de-pago/usar-eliminacion-de-medio-de-pago';
import { usarMediosDePago } from '../composables/medios-de-pago/usar-medios-de-pago';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const ventana = VENTANAS_CUENTAS_POR_COBRAR.mediosDePago;
const PERMISOS_DE_INTERCAMBIO = {
  importar: 'cuentas-por-cobrar.medios-de-pago.importar',
  exportar: 'cuentas-por-cobrar.medios-de-pago.exportar',
};
const { registros, cargando, cargar, intercambio, edicion, enviando, errores, abrir, guardar } = usarMediosDePago();
const { eliminar } = usarEliminacionDeMedioDePago(cargar);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase v-permiso="'cuentas-por-cobrar.medios-de-pago.crear'" :icono="Plus" @click="abrir()">{{
        ventana.nuevo
      }}</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      titulo="Todavía no hay medios de pago"
      descripcion="Los medios de pago son las formas en que le pagan: efectivo, tarjeta, transferencia o cheque."
    >
      <BotonBase v-permiso="'cuentas-por-cobrar.medios-de-pago.crear'" :icono="Plus" @click="abrir()">{{
        ventana.nuevo
      }}</BotonBase>
    </EstadoVacio>
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="String(registro.nombre)"
          :detalles="detallesDeMedioDePago(registro)"
          permiso="cuentas-por-cobrar.medios-de-pago.editar"
          permiso-eliminar="cuentas-por-cobrar.medios-de-pago.eliminar"
          :eliminable="!registro.claveDeSistema"
          :inactivo="!registro.activo"
          @editar="abrir(registro)"
          @eliminar="eliminar(registro)"
        />
      </li>
    </ul>

    <VentanaDeMedioDePago
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar medios de pago"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
