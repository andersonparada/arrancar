<script setup lang="ts">
import { Plug, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { propsDeVacio } from '@/modulos/core/ayuda/vacio-de-lista';
import AsistenteDeConexion from '../componentes/AsistenteDeConexion.vue';
import TarjetaDeConexion from '../componentes/TarjetaDeConexion.vue';
import VentanasDeConexion from '../componentes/VentanasDeConexion.vue';
import type { AccionDeConexion } from '../composables/edicion-de-conexion';
import { usarConexiones } from '../composables/usar-conexiones';
import { usarCambioDeCertificador } from '../composables/usar-cambio-de-certificador';
import { usarFacturaDePrueba } from '../composables/usar-factura-de-prueba';
import type { Conexion } from '../servicios/conexiones.api';
import { AYUDA_FACTURACION_FEL, VACIOS_FACTURACION_FEL } from '../ayuda';
import { VENTANAS_FACTURACION_FEL } from '../textos';

const ventana = VENTANAS_FACTURACION_FEL.conexiones;
const sesion = usarSesion();
const { conexiones, certificadores, cargando, cambiarEstado, asistente, reanudacion, cargar } = usarConexiones();
const cambio = usarCambioDeCertificador(cargar);
const prueba = usarFacturaDePrueba();
const { edicion, enviando, errores, abrir, continuar } = asistente;

function hacer(conexion: Conexion, accion: AccionDeConexion): void {
  if (accion === 'configurar') abrir(conexion);
  else if (accion === 'reanudar') reanudacion.abrir(conexion);
  else if (accion === 'factura_de_prueba') prueba.abrir(conexion);
  else if (accion === 'cambiar_certificador' || accion === 'volver_al_portal') void cambio.abrir(conexion, accion);
  else void cambiarEstado(conexion, accion);
}
</script>

<template>
  <div>
    <EncabezadoPagina
      :titulo="ventana.titulo"
      :descripcion="ventana.descripcion"
      :ayuda="AYUDA_FACTURACION_FEL.conexiones"
    >
      <BotonBase v-permiso="'facturacion-fel.conexiones.crear'" :icono="Plus" @click="abrir()">{{
        ventana.nuevo
      }}</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!conexiones.length"
      :icono="Plug"
      v-bind="propsDeVacio(VACIOS_FACTURACION_FEL.conexiones, sesion.puede('facturacion-fel.conexiones.crear'))"
      @accion="abrir()"
    />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="conexion in conexiones" :key="conexion.id">
        <TarjetaDeConexion :conexion="conexion" @accion="hacer(conexion, $event)" />
      </li>
    </ul>

    <AsistenteDeConexion
      v-model="edicion"
      :certificadores="certificadores"
      :errores="errores"
      :enviando="enviando"
      @continuar="continuar"
      @cerrar="edicion.abierta = false"
    />
    <VentanasDeConexion :prueba="prueba" :reanudacion="reanudacion" :cambio="cambio" />
  </div>
</template>
