<script setup lang="ts">
import { computed, reactive } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { nombreDeCategoria } from '../../composables/animales/textos-de-animales';
import { textoDeCabezas } from '../../composables/cabezas/lotes-por-cabezas';
import {
  cabezasPorAnotar,
  diferenciasDeLotes,
  esFaltante,
  textoDeLoAnotado,
} from '../../composables/conteos/edicion-de-diferencia';
import { usarDiferenciasDeLotes } from '../../composables/conteos/usar-diferencias-de-lotes';
import type { FichaDeConteo, LineaDeConteo } from '../../servicios/conteos.api';

/** Lo que no cuadró en los lotes por cabezas: cada diferencia se confirma como baja o como alta. */
const props = defineProps<{ ficha: FichaDeConteo; recargar: () => Promise<void> }>();
const d = reactive(
  usarDiferenciasDeLotes(
    () => props.ficha.id,
    () => props.recargar(),
  ),
);
const lineas = computed(() => diferenciasDeLotes(props.ficha.lineas));
const TIPOS = [
  { valor: 'extravio' as const, texto: 'Extravío' },
  { valor: 'robo' as const, texto: 'Robo' },
];
const rotulo = (l: LineaDeConteo) => `Lote ${l.loteCodigo} · ${nombreDeCategoria(l.categoria)}`;
const cuanto = (l: LineaDeConteo) =>
  [
    `${(l.diferencia ?? 0) < 0 ? 'Faltan' : 'Sobran'} ${textoDeCabezas(Math.abs(l.diferencia ?? 0))}`,
    textoDeLoAnotado(l),
  ]
    .filter(Boolean)
    .join(' · ');
</script>

<template>
  <TarjetaBase v-if="lineas.length" class="space-y-3">
    <h2 class="font-semibold">Diferencias en lotes por cabezas</h2>
    <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
      <li v-for="(l, i) in lineas" :key="i" class="flex flex-wrap items-center justify-between gap-2 py-2">
        <div class="min-w-0">
          <p class="font-medium">{{ rotulo(l) }}</p>
          <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ cuanto(l) }}</p>
        </div>
        <BotonBase
          v-if="cabezasPorAnotar(l) && (l.diferencia ?? 0) < 0"
          v-permiso="'ganaderia.bajas.crear'"
          variante="secundario"
          class="min-h-11"
          @click="d.abrir(l)"
        >
          Dar de baja
        </BotonBase>
        <BotonBase
          v-else-if="cabezasPorAnotar(l)"
          v-permiso="'ganaderia.animales.crear'"
          variante="secundario"
          class="min-h-11"
          @click="d.abrir(l)"
        >
          Anotar como alta
        </BotonBase>
      </li>
    </ul>

    <VentanaModal
      :abierta="!!d.edicion.linea"
      :titulo="esFaltante(d.edicion) ? 'Dar de baja el faltante' : 'Anotar el sobrante'"
      @cerrar="d.cerrar"
    >
      <form id="form-diferencia-de-lote" class="space-y-4" @submit.prevent="d.guardar">
        <p class="text-sm" role="status">
          {{ d.edicion.linea ? rotulo(d.edicion.linea) : '' }}. Lleva la fecha del conteo.
        </p>
        <CampoTexto
          v-model="d.edicion.cabezas"
          etiqueta="Cabezas"
          modo-de-entrada="numeric"
          :error="d.errores.cabezas"
        />
        <CampoSelector v-if="esFaltante(d.edicion)" v-model="d.edicion.tipo" etiqueta="Qué fue" :opciones="TIPOS" />
        <CampoTexto
          v-model="d.edicion.detalle"
          :etiqueta="esFaltante(d.edicion) ? 'Qué pasó' : 'De dónde salen (opcional)'"
          :longitud-maxima="300"
          :error="d.errores.detalleDeCausa ?? d.errores.detalle"
        />
      </form>
      <template #pie>
        <BotonBase variante="secundario" @click="d.cerrar">Cancelar</BotonBase>
        <BotonBase tipo="submit" form="form-diferencia-de-lote" :cargando="d.enviando">Confirmar</BotonBase>
      </template>
    </VentanaModal>
  </TarjetaBase>
</template>
