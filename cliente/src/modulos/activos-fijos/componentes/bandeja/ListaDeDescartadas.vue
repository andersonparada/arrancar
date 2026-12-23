<script setup lang="ts">
import { ArchiveX, SearchX } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import PaginacionDeLista from '@/modulos/core/componentes/PaginacionDeLista.vue';
import { hayFiltros, type FiltrosDeDescartadas as Filtros } from '../../composables/bandeja/filtros-de-descartadas';
import type { usarDescartadas } from '../../composables/bandeja/usar-descartadas';
import FiltrosDeDescartadas from './FiltrosDeDescartadas.vue';
import TarjetaDeDescartada from './TarjetaDeDescartada.vue';

/** Lo descartado de la bandeja, con filtros y páginas, lo más reciente primero. */
defineProps<{ descartadas: ReturnType<typeof usarDescartadas> }>();
const filtros = defineModel<Filtros>('filtros', { required: true });
const pagina = defineModel<number>('pagina', { required: true });
</script>

<template>
  <FiltrosDeDescartadas
    v-model="filtros"
    :proveedores="descartadas.proveedores"
    :error-de-fechas="descartadas.errorDeFechas"
    @quitar="descartadas.quitarFiltros"
  />
  <p v-if="descartadas.cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <EstadoVacio v-else-if="descartadas.fallo" :icono="ArchiveX" titulo="No se pudo cargar lo descartado">
    <BotonBase variante="secundario" @click="descartadas.cargar">Intentar de nuevo</BotonBase>
  </EstadoVacio>
  <EstadoVacio
    v-else-if="!descartadas.respuesta.lineas.length"
    :icono="hayFiltros(descartadas.filtros) ? SearchX : ArchiveX"
    :titulo="hayFiltros(descartadas.filtros) ? 'Nada coincide con los filtros' : 'No hay líneas descartadas'"
    :descripcion="
      hayFiltros(descartadas.filtros)
        ? 'Quite o cambie los filtros para ver las demás.'
        : 'Lo que se descarte en «Por capitalizar» queda aquí, con su motivo, y se puede devolver.'
    "
  />
  <template v-else>
    <ul class="space-y-3">
      <li v-for="linea in descartadas.respuesta.lineas" :key="linea.lineaId">
        <TarjetaDeDescartada
          :linea="linea"
          :devolviendo="descartadas.devolviendo === linea.lineaId"
          @devolver="descartadas.devolver"
        />
      </li>
    </ul>
    <PaginacionDeLista
      v-model="pagina"
      :limite="descartadas.respuesta.porPagina"
      :total="descartadas.respuesta.total"
    />
  </template>
</template>
