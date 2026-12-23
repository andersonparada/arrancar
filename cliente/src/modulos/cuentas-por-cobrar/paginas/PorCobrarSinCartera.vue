<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck, RefreshCw, SearchX } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import FiltrosDeSinCartera from '../componentes/sin-cartera/FiltrosDeSinCartera.vue';
import ListaDePendientes from '../componentes/sin-cartera/ListaDePendientes.vue';
import { usarSinCartera } from '../composables/sin-cartera/usar-sin-cartera';
import { VENTANA_SIN_CARTERA } from '../textos-de-sin-cartera';

/** «Por cobrar sin cartera»: ingresar a la cartera, en lote, lo que quedó fuera mientras estaba apagada. */
const sesion = usarSesion();
const bandeja = usarSinCartera();
const { datos, cargando, fallo, filtros, visibles, cargar } = bandeja;
const verEnElLibro = computed(
  () => sesion.moduloActivo('libro-de-ventas') && sesion.puede('libro-de-ventas.documentos.ver'),
);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="VENTANA_SIN_CARTERA.titulo" :descripcion="VENTANA_SIN_CARTERA.descripcion" />
    <p v-if="cargando && datos.length === 0" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="fallo"
      :icono="RefreshCw"
      titulo="No se pudo traer la bandeja"
      descripcion="Revise su conexión e inténtelo de nuevo."
    >
      <BotonBase variante="secundario" @click="cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <EstadoVacio
      v-else-if="datos.length === 0"
      :icono="CircleCheck"
      titulo="No hay nada sin cartera"
      descripcion="Todo lo pendiente de cobro ya está en la cartera."
    />
    <template v-else>
      <FiltrosDeSinCartera v-model="filtros" />
      <EstadoVacio
        v-if="visibles.length === 0"
        :icono="SearchX"
        titulo="Nada coincide con la búsqueda"
        descripcion="Cambie el texto o escoja «Todo» en Qué mostrar. Lo que ya marcó sigue marcado."
      />
      <ListaDePendientes v-else :bandeja="bandeja" :ver-en-el-libro="verEnElLibro" />
    </template>
  </div>
</template>
