<script setup lang="ts">
import { Plus, Scale } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import FiltrosDeAjustes from '../componentes/ajustes/FiltrosDeAjustes.vue';
import { detallesDeLaTarjetaDeAjuste, tituloDeAjuste } from '../composables/ajustes/detalles-de-ajuste';
import { ETIQUETAS_DE_ESTADO_DE_AJUSTE } from '../composables/ajustes/textos-de-ajuste';
import { usarListaDeAjustes } from '../composables/ajustes/usar-lista-de-ajustes';
import { VENTANAS_INVENTARIOS } from '../textos';

const ventana = VENTANAS_INVENTARIOS.ajustes;
const router = useRouter();
const { filtros, ajustes, cargando, referencias, hayFiltros, limpiar } = usarListaDeAjustes();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase
        v-permiso="'inventarios.ajustes.crear'"
        :icono="Plus"
        @click="router.push({ name: 'inventarios.ajustes.nuevo' })"
      >
        Nuevo ajuste
      </BotonBase>
    </EncabezadoPagina>

    <FiltrosDeAjustes
      v-model="filtros"
      :opciones-de-bodegas="referencias.opcionesDeBodegas.value"
      :con-bodegas="referencias.hayBodegas"
    />

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!ajustes.length"
      :icono="Scale"
      :titulo="hayFiltros ? 'Ningún ajuste coincide con los filtros' : 'Todavía no hay ajustes'"
      :descripcion="
        hayFiltros
          ? 'Pruebe con otro estado, bodega o fechas, o quite los filtros para ver todos.'
          : 'Registre un ajuste cuando falte o sobre mercadería, o para corregir una salida registrada de más.'
      "
    >
      <BotonBase v-if="hayFiltros" variante="secundario" @click="limpiar">Quitar filtros</BotonBase>
    </EstadoVacio>
    <ul v-else class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      <li v-for="ajuste in ajustes" :key="ajuste.id">
        <TarjetaDeRegistro
          :titulo="tituloDeAjuste(ajuste)"
          :detalles="detallesDeLaTarjetaDeAjuste(ajuste)"
          permiso="inventarios.ajustes.ver"
          solo-lectura
          :insignia="ETIQUETAS_DE_ESTADO_DE_AJUSTE[ajuste.estado]"
          :destino="{ name: 'inventarios.ajustes.ficha', params: { ajusteId: ajuste.id } }"
        />
      </li>
    </ul>
  </div>
</template>
