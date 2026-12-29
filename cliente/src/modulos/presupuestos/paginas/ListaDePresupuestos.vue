<script setup lang="ts">
import { Inbox, Plus } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import { propsDeVacio } from '@/modulos/core/ayuda/vacio-de-lista';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDePresupuesto, insigniaDe } from '../composables/presupuestos/detalles-de-presupuesto';
import { usarListaDePresupuestos } from '../composables/presupuestos/usar-lista-de-presupuestos';
import { AYUDA_PRESUPUESTOS, VACIOS_PRESUPUESTOS } from '../ayuda';
import { VENTANAS_PRESUPUESTOS } from '../textos';

const ventana = VENTANAS_PRESUPUESTOS.presupuestos;
const router = useRouter();
const sesion = usarSesion();
const irANueva = () => router.push({ name: 'presupuestos.presupuestos.nuevo' });
const { registros, cargando } = usarListaDePresupuestos();
</script>

<template>
  <div>
    <EncabezadoPagina
      :titulo="ventana.titulo"
      :descripcion="ventana.descripcion"
      :ayuda="AYUDA_PRESUPUESTOS.presupuestos"
    >
      <BotonBase v-permiso="'presupuestos.presupuestos.crear'" :icono="Plus" @click="irANueva">
        {{ ventana.nuevo }}
      </BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      v-bind="propsDeVacio(VACIOS_PRESUPUESTOS.presupuestos, sesion.puede('presupuestos.presupuestos.crear'))"
      @accion="irANueva"
    />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="registro.nombre"
          :detalles="detallesDePresupuesto(registro)"
          :insignia="insigniaDe(registro)"
          permiso="presupuestos.presupuestos.editar"
          :destino="{ name: 'presupuestos.presupuestos.ficha', params: { presupuestoId: registro.id } }"
        />
      </li>
    </ul>
  </div>
</template>
