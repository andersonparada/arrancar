<script setup lang="ts">
import { computed } from 'vue';
import { Plus, Save, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import {
  categoriasDeLasEspecies,
  categoriasDeLotes,
  nombreDeCategoria,
  NOMBRES_DE_PROPIEDAD,
} from '../../composables/animales/textos-de-animales';
import type { Propiedad } from '../../servicios/animales.api';
import type { Lote } from '../../servicios/lotes.api';
import { NOMBRE_SIN_POTRERO } from '../../composables/conteos/alcance-de-conteo';
import { SIN_POTRERO, type EdicionDeLineas, type FilaDeConteo } from '../../composables/conteos/edicion-de-lineas';
import { conRasgo, NOMBRES_DE_ESPECIE, type Especie } from '../../composables/especies';

/**
 * Lo contado por corte: una fila por categoría (y por potrero, si se cuenta por potrero). Con el celular cada fila es una
 * tarjeta; nada se desplaza hacia los lados.
 */
const props = defineProps<{
  potreros: OpcionDeRegistro[];
  especies: Especie[];
  errores: Record<string, string>;
  total: number;
  sinGuardar: boolean;
  enviando: boolean;
  /** Los lotes por cabezas de la finca; sin ellos no se nombran. */
  lotes: Lote[];
}>();
const emit = defineEmits<{ agregar: []; quitar: [clave: number]; guardar: [] }>();
const edicion = defineModel<EdicionDeLineas>({ required: true });

const especiesSueltas = computed(() => conRasgo(props.especies, 'porAnimal'));
const opcionesDeEspecie = computed(() =>
  especiesSueltas.value.map((valor) => ({ valor, texto: NOMBRES_DE_ESPECIE[valor] })),
);
const opcionesDePropiedad = (Object.keys(NOMBRES_DE_PROPIEDAD) as Propiedad[]).map((valor) => ({
  valor,
  texto: NOMBRES_DE_PROPIEDAD[valor],
}));
const opcionesDeLote = computed(() => [
  { valor: null, texto: 'Sin lote (con arete)' },
  ...props.lotes.map((lote) => ({ valor: lote.id as string | null, texto: lote.nombre })),
]);
/** El lote ya dice la especie y de quién son las cabezas. */
function ponerLote(fila: FilaDeConteo, loteId: string | null | undefined): void {
  const lote = props.lotes.find((l) => l.id === loteId);
  Object.assign(fila, { loteId: loteId ?? null, categoria: null });
  if (lote) Object.assign(fila, { especie: lote.especie, propiedad: lote.propiedad ?? 'propio', parcelaId: null });
}
/** La línea de un lote admite además las categorías que solo van por lote. */
const categoriasDe = ({ especie, loteId }: FilaDeConteo) =>
  (loteId ? categoriasDeLotes : categoriasDeLasEspecies)([especie]).map((valor) => ({
    valor,
    texto: nombreDeCategoria(valor),
  }));
const potrerosElegibles = computed(() => [
  ...props.potreros.filter((potrero) => potrero.valor !== null),
  { valor: SIN_POTRERO, texto: NOMBRE_SIN_POTRERO },
]);
</script>

<template>
  <TarjetaBase class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="font-semibold">Lo contado</h2>
      <CampoInterruptor v-model="edicion.porPotrero" etiqueta="Contar por potrero" />
    </div>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      {{
        edicion.porPotrero
          ? 'Cada fila lleva su potrero. Se comparan los potreros que cuente y el ganado «Sin potrero», que si ese día había y no lo cuenta entra con 0.'
          : 'Cuente la finca entera por categoría. Si prefiere contar potrero por potrero, active «Contar por potrero».'
      }}
    </p>

    <p v-if="lotes.length" class="text-sm text-tierra-600 dark:text-tierra-300">
      Los lotes por cabezas de la finca se cuentan aparte, eligiendo el lote. El que no cuente entra con 0 al cerrar.
    </p>

    <ul class="space-y-3">
      <li
        v-for="fila in edicion.filas"
        :key="fila.clave"
        class="grid grid-cols-1 gap-3 rounded-xl border border-tierra-200 p-3 sm:grid-cols-2 lg:grid-cols-6 dark:border-tierra-700"
      >
        <CampoSelector
          v-if="lotes.length || fila.loteId"
          :model-value="fila.loteId ?? null"
          etiqueta="Lote"
          :opciones="opcionesDeLote"
          @update:model-value="(loteId) => ponerLote(fila, loteId)"
        />
        <CampoSelector
          v-if="edicion.porPotrero && !fila.loteId"
          v-model="fila.parcelaId"
          etiqueta="Potrero"
          :opciones="potrerosElegibles"
          :error="errores[`${fila.clave}.parcelaId`]"
        />
        <CampoSelector
          v-if="especiesSueltas.length > 1 && !fila.loteId"
          v-model="fila.especie"
          etiqueta="Especie"
          :opciones="opcionesDeEspecie"
        />
        <CampoSelector
          v-model="fila.categoria"
          etiqueta="Categoría"
          :opciones="categoriasDe(fila)"
          :error="errores[`${fila.clave}.categoria`]"
        />
        <CampoSelector
          v-if="!fila.loteId"
          v-model="fila.propiedad"
          etiqueta="De quién es"
          :opciones="opcionesDePropiedad"
        />
        <CampoTexto
          v-model="fila.cabezas"
          etiqueta="Cabezas"
          modo-de-entrada="numeric"
          autocompletar="off"
          :error="errores[`${fila.clave}.cabezas`]"
        />
        <div class="flex items-end">
          <BotonBase variante="secundario" :icono="Trash2" class="min-h-11" @click="emit('quitar', fila.clave)">
            Quitar
          </BotonBase>
        </div>
      </li>
    </ul>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <BotonBase variante="secundario" :icono="Plus" class="min-h-11" @click="emit('agregar')">
        Agregar categoría
      </BotonBase>
      <p class="text-sm font-medium" role="status">Total: {{ total }} cabezas</p>
    </div>
    <div class="flex flex-wrap items-center justify-end gap-3">
      <p v-if="sinGuardar" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
        Hay cambios sin guardar.
      </p>
      <BotonBase
        :icono="Save"
        :cargando="enviando"
        :deshabilitado="!sinGuardar"
        class="min-h-11"
        @click="emit('guardar')"
      >
        Guardar lo contado
      </BotonBase>
    </div>
  </TarjetaBase>
</template>
