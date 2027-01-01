<script setup lang="ts">
import { computed, ref } from 'vue';
import BotonBase from '../BotonBase.vue';
import CampoTexto from '../CampoTexto.vue';
import type { VentasDelDia } from '../../composables/usar-ventas-del-dia';
import { montoDe } from '../../utilidades/ventas-anotadas';
import {
  buscarEnElDia,
  preguntaDelMotivo,
  textoDeDiferencia,
  textoDeMarcadas,
  type VentaElegible,
} from '../../utilidades/ventas-del-dia';
import { formatearFecha } from '../../utilidades/formato';
import AvisosDelDia from './AvisosDelDia.vue';
import FalloAlCargarElDia from './FalloAlCargarElDia.vue';

const DE_A = 50;

/** Las ventas del día con casillas: se quitan las que no van y, si hace falta, se suman las de otro día. */
const props = defineProps<{ delDia: VentasDelDia }>();
const { ventas, ids, motivo, factura, suma, marcado, falta, cargando, fallo, marcar, cargar, reintentar } =
  props.delDia;
const texto = ref('');
const cuantasALaVista = ref(DE_A);
const otroDia = ref('');
const halladas = computed(() => buscarEnElDia(ventas.value, texto.value));
const aLaVista = computed(() => halladas.value.slice(0, cuantasALaVista.value));
const deVariosDias = computed(() => new Set(ventas.value.map(({ dia }) => dia)).size > 1);
const porque = computed(() => (ids.value.length ? preguntaDelMotivo(marcado.value) : null));
const cuadra = computed(() => suma.value === factura.value.totalCentavos);
const marcadas = computed(() => new Set(ids.value));

const marcarTodas = () => (ids.value = ventas.value.map(({ ventaId }) => ventaId));
const detalle = (venta: VentaElegible) =>
  [venta.caja, deVariosDias.value && formatearFecha(venta.dia), !venta.marcada && 'cliente con NIT']
    .filter(Boolean)
    .join(' · ');

function sumarOtroDia(dia: string | null | undefined): void {
  otroDia.value = dia ?? '';
  if (dia && dia.length === 10 && dia <= factura.value.fecha) void cargar(dia, true);
}
</script>

<template>
  <div class="space-y-3 text-sm">
    <CampoTexto v-model="texto" etiqueta="Buscar por número o monto" />
    <div class="flex flex-wrap gap-2">
      <BotonBase variante="secundario" pequeno @click="marcarTodas">Marcar todas</BotonBase>
      <BotonBase variante="secundario" pequeno @click="ids = []">Quitar todas</BotonBase>
    </div>
    <AvisosDelDia :del-dia="delDia" />
    <p v-if="cargando" role="status">Cargando las ventas…</p>
    <FalloAlCargarElDia v-if="fallo" :mensaje="fallo" @reintentar="reintentar" />
    <p v-if="!halladas.length && !cargando">No hay ventas que coincidan.</p>
    <ul class="divide-y divide-tierra-100 dark:divide-tierra-800">
      <li v-for="venta in aLaVista" :key="venta.ventaId">
        <label class="flex min-h-11 cursor-pointer items-center gap-3 py-1">
          <input
            type="checkbox"
            :checked="marcadas.has(venta.ventaId)"
            class="size-4 shrink-0 accent-campo-600"
            @change="marcar(venta.ventaId)"
          />
          <span class="min-w-0 flex-1 wrap-break-word">
            Venta n.º {{ venta.numero }}
            <span class="block text-xs text-tierra-500 dark:text-tierra-400">{{ detalle(venta) }}</span>
          </span>
          <span class="tabular-nums">{{ montoDe(venta.totalCentavos) }}</span>
        </label>
      </li>
    </ul>
    <BotonBase v-if="halladas.length > cuantasALaVista" variante="fantasma" @click="cuantasALaVista += DE_A">
      Ver más ({{ halladas.length - cuantasALaVista }})
    </BotonBase>
    <CampoTexto
      :model-value="otroDia"
      etiqueta="¿Cubre también otro día? Agregue sus ventas"
      tipo="date"
      :maximo="factura.fecha"
      @update:model-value="sumarOtroDia"
    />
    <template v-if="porque">
      <p v-if="!cuadra" role="alert" class="font-medium text-trigo-800 dark:text-trigo-300">
        {{ textoDeDiferencia(suma, factura.totalCentavos, ids.length) }} Anote la venta que falte o quite las que no
        van. Si no se puede, regístrela con la diferencia: no se anota ingreso ni deuda por ella y la revisa su
        contador.
      </p>
      <CampoTexto v-model="motivo" :etiqueta="porque" :longitud-maxima="300" requerido />
    </template>
    <p
      role="status"
      class="sticky -bottom-4 -mx-5 px-5 border-t border-tierra-100 bg-white py-2 font-semibold dark:border-tierra-800 dark:bg-tierra-900"
    >
      Suma {{ montoDe(suma) }} de {{ montoDe(factura.totalCentavos) }} · {{ textoDeMarcadas(ids.length) }}
      <span v-if="cuadra" class="text-campo-700 dark:text-campo-300">(cuadra)</span>
      <span v-if="falta && ids.length && !cargando" class="block text-xs font-normal">{{ falta }}</span>
    </p>
  </div>
</template>
