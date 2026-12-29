<script setup lang="ts">
import { FileText, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import FormasConCertificador from '../componentes/formas/FormasConCertificador.vue';
import VentanaDeForma from '../componentes/formas/VentanaDeForma.vue';
import { detallesDeForma } from '../composables/formas/detalles-de-forma';
import { usarFormas } from '../composables/formas/usar-formas';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const ventana = VENTANAS_CUENTAS_POR_COBRAR.formas;
const sesion = usarSesion();
const conFacturaElectronica = sesion.moduloActivo('facturacion-fel') && sesion.moduloActivo('libro-de-ventas');
const PERMISOS_DE_INTERCAMBIO = { exportar: 'cuentas-por-cobrar.formas.exportar' };
const { registros, cargando, intercambio, cajasParaElegir, usuariosParaElegir, ...formulario } = usarFormas();
const { edicion, enviando, errores, abrir, guardar, eliminar } = formulario;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio :permisos="PERMISOS_DE_INTERCAMBIO" @exportar="intercambio.exportar" />
      <BotonBase v-permiso="'cuentas-por-cobrar.formas.crear'" :icono="Plus" @click="abrir()">{{
        ventana.nuevo
      }}</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="FileText"
      titulo="Todavía no hay formas de venta"
      descripcion="Una forma de venta dice cómo se documenta lo que se vende: el título del comprobante, el papel, su numeración y en qué cajas y con qué usuarios se usa."
    >
      <BotonBase v-permiso="'cuentas-por-cobrar.formas.crear'" :icono="Plus" @click="abrir()">{{
        ventana.nuevo
      }}</BotonBase>
    </EstadoVacio>
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="registro.nombre"
          :detalles="detallesDeForma(registro)"
          permiso="cuentas-por-cobrar.formas.editar"
          permiso-eliminar="cuentas-por-cobrar.formas.eliminar"
          eliminable
          :inactivo="!registro.activa"
          @editar="abrir(registro)"
          @eliminar="eliminar(registro)"
        />
      </li>
    </ul>

    <FormasConCertificador v-if="conFacturaElectronica" />

    <VentanaDeForma
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      :cajas="cajasParaElegir"
      :usuarios="usuariosParaElegir"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
  </div>
</template>
