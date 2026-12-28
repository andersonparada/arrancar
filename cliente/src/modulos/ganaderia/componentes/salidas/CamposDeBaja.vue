<script setup lang="ts">
import { computed, watch } from 'vue';
import { algunaTiene } from '../../composables/especies';
import { usarEspeciesHabilitadas } from '../../composables/usar-especies-habilitadas';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import { etiquetaDelDetalle, type EdicionDeBaja } from '../../composables/salidas/edicion-de-baja';
import {
  AYUDA_POR_TIPO_DE_BAJA,
  NOMBRES_DE_TIPO_DE_BAJA,
  TIPOS_DE_BAJA_SIN_VENTA,
} from '../../composables/salidas/textos-de-salidas';
import { opcionesDeCausa, puedeParir } from '../../composables/salidas/causas-de-muerte';
import type { LotesPorCabezas } from '../../composables/cabezas/usar-lotes-por-cabezas';
import SelectorDeAnimal from '../animales/SelectorDeAnimal.vue';
import CamposDeCabezasQueSalen from '../cabezas/CamposDeCabezasQueSalen.vue';
import SelectorDeQueSale from '../cabezas/SelectorDeQueSale.vue';

/** Los campos de una baja: qué animal, cómo salió y, según el tipo, la causa y el detalle. */
const props = defineProps<{
  errores: Record<string, string>;
  conCausa: boolean;
  detalleObligatorio: boolean;
  unidadDePeso: string;
  cabezas: LotesPorCabezas;
  /** La categoría del animal elegido, para no ofrecer causas que no le tocan. */
  categoriaDelAnimal: string | null;
}>();
const edicion = defineModel<EdicionDeBaja>({ required: true });
const hoy = hoyEnIso();

const tipos = [
  { valor: null, texto: 'Elija una opción' },
  ...TIPOS_DE_BAJA_SIN_VENTA.map((valor) => ({ valor, texto: NOMBRES_DE_TIPO_DE_BAJA[valor] })),
];
const deQuienes = computed(() => {
  const categoria = edicion.value.porCabezas ? edicion.value.categoria : props.categoriaDelAnimal;
  return categoria ? [categoria] : [];
});
const causas = computed(() => [{ valor: null, texto: 'Elija una opción' }, ...opcionesDeCausa(deQuienes.value)]);
watch(deQuienes, (categorias) => {
  if (edicion.value.causa === 'parto' && !puedeParir(categorias)) edicion.value.causa = null;
});
const ayuda = computed(() => (edicion.value.tipo ? AYUDA_POR_TIPO_DE_BAJA[edicion.value.tipo] : undefined));
const causa = computed({
  get: () => edicion.value.causa as string | null,
  set: (valor) => (edicion.value.causa = valor as EdicionDeBaja['causa']),
});
const etiquetaDeDetalle = computed(
  () => etiquetaDelDetalle(edicion.value.tipo) + (props.detalleObligatorio ? '' : ' (opcional)'),
);
const habilitadas = usarEspeciesHabilitadas();
const conAnimales = computed(() => algunaTiene(habilitadas.value, 'porAnimal'));
</script>

<template>
  <div class="space-y-4">
    <TarjetaBase class="space-y-3">
      <h2 class="font-semibold">Qué sale</h2>
      <SelectorDeQueSale
        v-if="cabezas.lotes.value.length && conAnimales"
        v-model="edicion.porCabezas"
        etiqueta="Qué sale"
        animales="Un animal"
      />
      <CamposDeCabezasQueSalen v-if="edicion.porCabezas" v-model="edicion" :del-dia="cabezas" :errores="errores" />
      <SelectorDeAnimal
        v-else
        v-model="edicion.animalId"
        etiqueta="Animal (escriba el arete o el nombre)"
        :texto-actual="edicion.animalTexto"
        requerido
        :error="errores.animalId"
        @texto="(texto) => (edicion.animalTexto = texto)"
      />
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Para una venta use «Ventas de ganado»: allí queda el documento y el comprador.
      </p>
    </TarjetaBase>

    <TarjetaBase>
      <h2 class="mb-4 font-semibold">Cómo salió</h2>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.fecha"
          etiqueta="Fecha"
          tipo="date"
          :maximo="hoy"
          requerido
          :error="errores.fecha"
        />
        <CampoSelector
          v-model="edicion.tipo"
          etiqueta="Tipo de baja"
          :opciones="tipos"
          requerido
          :error="errores.tipo"
        />
        <p v-if="ayuda" class="text-sm text-tierra-600 sm:col-span-2 dark:text-tierra-300" role="status">{{ ayuda }}</p>
        <CampoSelector
          v-if="conCausa"
          v-model="causa"
          etiqueta="Causa de la muerte"
          :opciones="causas"
          requerido
          :error="errores.causa"
        />
        <CampoTexto
          v-if="edicion.tipo"
          v-model="edicion.detalleDeCausa"
          class="sm:col-span-2"
          :etiqueta="etiquetaDeDetalle"
          multilinea
          :requerido="detalleObligatorio"
          :longitud-maxima="300"
          contar
          :error="errores.detalleDeCausa"
        />
        <CampoTexto
          v-model="edicion.peso"
          :etiqueta="`Peso (${unidadDePeso}, opcional)`"
          modo-de-entrada="decimal"
          sin-correccion
          :error="errores.peso"
        />
      </div>
      <CampoTexto
        v-model="edicion.observaciones"
        class="mt-4"
        etiqueta="Observaciones"
        multilinea
        :longitud-maxima="500"
        contar
        :error="errores.observaciones"
      />
    </TarjetaBase>
  </div>
</template>
