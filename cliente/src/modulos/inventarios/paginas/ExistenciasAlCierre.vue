<script setup lang="ts">
import { Inbox, TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import TarjetaDeExistenciaAlCierre from '../componentes/cierres/TarjetaDeExistenciaAlCierre.vue';
import { nombreDelMes } from '../composables/cierres/logica-de-cierre';
import { usarExistenciasAlCierre } from '../composables/cierres/usar-existencias-al-cierre';

const props = defineProps<{ periodo: string }>();

const { texto, bodegaId, cargando, fallo, cargar, total, visibles, grupos, valor, opcionesDeBodegas, hayBodegas } =
  usarExistenciasAlCierre(props.periodo);
const volver = { texto: 'Volver a Cierre de inventario', ruta: { name: 'inventarios.cierres' } };
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina
      :titulo="`Existencias al cierre de ${nombreDelMes(periodo)}`"
      descripcion="La foto guardada al cerrar el mes: no cambia aunque después se registren movimientos."
      :volver="volver"
    />

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="fallo"
      :icono="TriangleAlert"
      titulo="No se pudieron cargar las existencias"
      descripcion="Es posible que el mes se haya reabierto o que todavía no se haya cerrado. Vuelva a intentarlo o regrese a la lista de cierres."
      role="alert"
    >
      <BotonBase variante="secundario" @click="cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <EstadoVacio
      v-else-if="!total"
      :icono="Inbox"
      titulo="Este mes se cerró sin existencias"
      descripcion="No había artículos con existencia en las bodegas que usted ve."
    />
    <template v-else>
      <form class="grid gap-3 sm:grid-cols-2" role="search" @submit.prevent>
        <CampoTexto v-model="texto" etiqueta="Buscar" tipo="search" placeholder="Código o nombre del artículo" />
        <CampoSelector v-if="hayBodegas" v-model="bodegaId" etiqueta="Bodega" :opciones="opcionesDeBodegas" />
      </form>
      <p v-if="visibles.length" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
        {{ visibles.length }} {{ visibles.length === 1 ? 'renglón' : 'renglones' }}
        <template v-if="valor !== null"> · valor {{ formatearMonto(valor) }}</template>
      </p>
      <EstadoVacio
        v-if="!visibles.length"
        :icono="Inbox"
        titulo="Ningún renglón coincide"
        descripcion="Pruebe con otra bodega o con otro texto de búsqueda."
      />
      <section
        v-for="grupo in grupos"
        :key="grupo.tipoDeInventario"
        :aria-labelledby="`tipo-${grupo.tipoDeInventario}`"
        class="space-y-2"
      >
        <h2
          :id="`tipo-${grupo.tipoDeInventario}`"
          class="flex justify-between gap-3 text-sm font-semibold text-tierra-600 dark:text-tierra-300"
        >
          <span>{{ grupo.etiqueta }}</span>
          <span v-if="grupo.valor !== null" class="tabular-nums">{{ formatearMonto(grupo.valor) }}</span>
        </h2>
        <ul class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <li
            v-for="renglon in grupo.renglones"
            :key="`${renglon.articuloId}-${renglon.bodegaId}-${renglon.enTransitoInterno}`"
          >
            <TarjetaDeExistenciaAlCierre :renglon="renglon" />
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
