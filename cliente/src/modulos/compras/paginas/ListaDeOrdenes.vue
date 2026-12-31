<script setup lang="ts">
import { ClipboardList, Plus } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { propsDeVacio } from '@/modulos/core/ayuda/vacio-de-lista';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { AYUDA_COMPRAS, VACIOS_COMPRAS } from '../ayuda';
import { detallesDeLaTarjeta, insigniaDeOrden } from '../composables/ordenes/detalles-de-orden';
import { OPCIONES_DE_ESTADO } from '../composables/ordenes/estados';
import { fechaDeHoy } from '../composables/ordenes/fechas';
import { usarListaDeOrdenes } from '../composables/ordenes/usar-lista-de-ordenes';
import { VENTANAS_COMPRAS } from '../textos';

const ventana = VENTANAS_COMPRAS.ordenes;
const router = useRouter();
const sesion = usarSesion();
const hoy = fechaDeHoy();
// Pedir es escribir precios: el servidor pide las dos cosas.
const puedePedir = sesion.puede('compras.ordenes.crear') && sesion.puede('compras.ordenes.ver-precios');
const irANueva = () => router.push({ name: 'compras.ordenes.nueva' });
const { todas, registros, estado, cargando } = usarListaDeOrdenes();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :ayuda="AYUDA_COMPRAS.ordenes">
      <BotonBase v-if="puedePedir" :icono="Plus" @click="irANueva">{{ ventana.nuevo }}</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!todas.length"
      :icono="ClipboardList"
      v-bind="propsDeVacio(VACIOS_COMPRAS.ordenes, puedePedir)"
      @accion="irANueva"
    />
    <template v-else>
      <CampoSelector v-model="estado" class="mb-4 sm:max-w-xs" etiqueta="Ver" :opciones="OPCIONES_DE_ESTADO" />
      <p v-if="!registros.length" class="text-sm text-tierra-600 dark:text-tierra-300">No hay órdenes así.</p>
      <ul class="grid gap-3 md:grid-cols-2">
        <li v-for="orden in registros" :key="orden.id">
          <TarjetaDeRegistro
            :titulo="orden.proveedorNombre"
            :detalles="detallesDeLaTarjeta(orden)"
            :insignia="insigniaDeOrden(orden, hoy)"
            permiso="compras.ordenes.editar"
            :destino="{ name: 'compras.ordenes.ficha', params: { ordenId: orden.id } }"
          />
        </li>
      </ul>
    </template>
  </div>
</template>
