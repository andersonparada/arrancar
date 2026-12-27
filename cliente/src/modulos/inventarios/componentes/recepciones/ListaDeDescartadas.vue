<script setup lang="ts">
import { PackageCheck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import PaginacionDeLista from '@/modulos/core/componentes/PaginacionDeLista.vue';
import {
  claveDeDescartada,
  hayFiltros,
  type FiltrosDeDescartadas,
} from '../../composables/recepciones/filtros-de-descartadas';
import type { Descartadas, LineaDescartada } from '../../servicios/recepciones.api';
import Filtros from './FiltrosDeDescartadas.vue';
import TarjetaDeDescartada from './TarjetaDeDescartada.vue';

/** Lo descartado de la bandeja, con filtros y páginas, lo más reciente primero. */
defineProps<{
  respuesta: Descartadas;
  proveedores: { valor: string; texto: string }[];
  errorDeFechas?: string;
  cargando: boolean;
  fallo: boolean;
  devolviendo: string | null;
}>();
const filtros = defineModel<FiltrosDeDescartadas>('filtros', { required: true });
const pagina = defineModel<number>('pagina', { required: true });
const emit = defineEmits<{ devolver: [linea: LineaDescartada]; quitarFiltros: []; reintentar: [] }>();
</script>

<template>
  <Filtros
    v-model="filtros"
    :proveedores="proveedores"
    :error-de-fechas="errorDeFechas"
    @quitar="emit('quitarFiltros')"
  />
  <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <EstadoVacio v-else-if="fallo" :icono="PackageCheck" titulo="No se pudo cargar lo descartado">
    <BotonBase variante="secundario" @click="emit('reintentar')">Intentar de nuevo</BotonBase>
  </EstadoVacio>
  <EstadoVacio
    v-else-if="!respuesta.lineas.length"
    :icono="PackageCheck"
    :titulo="hayFiltros(filtros) ? 'Nada coincide con los filtros' : 'No hay líneas descartadas'"
    :descripcion="hayFiltros(filtros) ? undefined : 'Lo que se descarte en «Por recibir» queda aquí, con su motivo.'"
  />
  <template v-else>
    <ul class="space-y-3">
      <li v-for="linea in respuesta.lineas" :key="claveDeDescartada(linea)">
        <TarjetaDeDescartada
          :linea="linea"
          :devolviendo="devolviendo === claveDeDescartada(linea)"
          @devolver="(elegida) => emit('devolver', elegida)"
        />
      </li>
    </ul>
    <PaginacionDeLista v-model="pagina" :limite="respuesta.limite" :total="respuesta.total" />
  </template>
</template>
