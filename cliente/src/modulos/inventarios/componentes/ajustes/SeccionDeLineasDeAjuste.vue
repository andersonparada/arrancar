<script setup lang="ts">
import { Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { EdicionDeLineaDeAjuste, TipoDeLinea } from '../../composables/ajustes/edicion-de-ajuste';
import type { usarSalidasCorregibles } from '../../composables/ajustes/usar-salidas-corregibles';
import type { CatalogoDeRenglones } from '../../composables/documentos/usar-catalogo-de-renglones';
import FilaDeLineaDeAjuste from './FilaDeLineaDeAjuste.vue';
import { opcionesDeLotesDelAjuste } from '../../composables/ajustes/opciones-de-lotes-de-ajuste';
import { fechaDeHoy } from '../../composables/compartido/fechas';

/** Las líneas del ajuste: cada una, un artículo con su diferencia y su causa. */
const props = defineProps<{
  lineas: EdicionDeLineaDeAjuste[];
  catalogo: CatalogoDeRenglones;
  salidas: ReturnType<typeof usarSalidasCorregibles>;
  bodegaId: string | null;
  errores: Record<string, string>;
  verCostos: boolean;
  conIva: boolean;
}>();
const opcionesDeLotesDe = (linea: EdicionDeLineaDeAjuste) =>
  opcionesDeLotesDelAjuste({
    lotes: props.catalogo.lotesDe(linea.articuloId),
    cantidades: props.catalogo.existenciasDeLotes.cantidades(linea.articuloId, props.bodegaId),
    ...{ tipo: linea.tipo, elegido: linea.loteId, hoy: fechaDeHoy() },
    unidad: props.catalogo.articuloDe(linea.articuloId)?.unidadBaseNombre ?? '',
  });
const emit = defineEmits<{
  agregar: [];
  quitar: [indice: number];
  elegirArticulo: [linea: EdicionDeLineaDeAjuste];
  cambiarTipo: [linea: EdicionDeLineaDeAjuste, tipo: TipoDeLinea];
  cambiarCausa: [linea: EdicionDeLineaDeAjuste];
}>();
</script>

<template>
  <section aria-labelledby="titulo-de-lineas" class="space-y-3">
    <h2 id="titulo-de-lineas" class="font-semibold">Diferencias por artículo</h2>
    <p v-if="errores.lineas" role="alert" class="text-sm text-red-700 dark:text-red-300">{{ errores.lineas }}</p>
    <ul class="space-y-3">
      <li v-for="(linea, indice) in lineas" :key="linea.clave">
        <FilaDeLineaDeAjuste
          :model-value="linea"
          :indice="indice"
          :errores="errores"
          :opciones-de-articulos="catalogo.opcionesDeArticulos.value"
          :opciones-de-unidades="catalogo.opcionesDeUnidadesDe(linea.articuloId)"
          :opciones-de-lotes="opcionesDeLotesDe(linea)"
          :opciones-de-salidas="salidas.opciones(linea.articuloId, bodegaId, linea.loteId)"
          :maneja-lotes="catalogo.articuloDe(linea.articuloId)?.manejaLotes ?? false"
          :ver-costos="verCostos"
          :puede-ver-salidas="salidas.puedeVer"
          :con-iva="conIva"
          @elegir-articulo="emit('elegirArticulo', linea)"
          @cambiar-tipo="(tipo) => emit('cambiarTipo', linea, tipo)"
          @cambiar-causa="emit('cambiarCausa', linea)"
          @quitar="emit('quitar', indice)"
        />
      </li>
    </ul>
    <BotonBase variante="secundario" :icono="Plus" @click="emit('agregar')">Agregar otro artículo</BotonBase>
  </section>
</template>
