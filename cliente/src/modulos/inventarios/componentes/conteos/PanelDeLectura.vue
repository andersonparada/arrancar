<script setup lang="ts">
import { errorDeCantidad } from '@/modulos/core/utilidades/cifra-escrita';
import { nextTick, ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import LectorDeCodigos from '@/modulos/core/componentes/LectorDeCodigos.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { sinCerosFinales } from '../../composables/compartido/cantidades';
import type { UltimaLecturaAnotada } from '../../composables/conteos/usar-lectura-de-conteo';
import type { Lote } from '../../servicios/articulos.api';
import type { LineaDeConteo } from '../../servicios/conteos.api';
import type { ArticuloLeido } from '../../composables/conteos/lotes-de-conteo';
import SelectorDeLoteDeConteo from './SelectorDeLoteDeConteo.vue';

/**
 * Lo que se hace al contar desde el teléfono: «Escanear» (o escribir el código y Enter, que es también como escribe un
 * lector de mano), pedir la cantidad de lo leído y anotarla. La cantidad reemplaza la anterior del mismo artículo.
 */
const props = defineProps<{
  codigo: string;
  candidatas: LineaDeConteo[];
  articulo: ArticuloLeido | null;
  lotes: Lote[] | null;
  elegida: LineaDeConteo | null;
  ultima: UltimaLecturaAnotada | null;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const emit = defineEmits<{
  leido: [codigo: string];
  escrito: [texto: string];
  elegir: [linea: LineaDeConteo];
  elegirLote: [lote: Lote];
  otroLote: [];
  guardar: [];
  cancelar: [];
}>();
const cantidad = defineModel<string>('cantidad', { required: true });
const busqueda = defineModel<string>('busqueda', { required: true });
const raiz = ref<HTMLElement | null>(null);

function alEnviarLaBusqueda(): void {
  if (busqueda.value.trim()) emit('escrito', busqueda.value);
}

// Al leer algo, la cantidad pasa a ser lo único que falta: el cursor ya está ahí.
// Al anotar o cancelar, el cursor vuelve a la búsqueda: el siguiente código del lector de mano entra ahí.
watch(
  () => props.elegida ?? props.codigo,
  async (actual) => {
    await nextTick();
    const campo = actual ? 'input[inputmode=decimal]' : 'input[type=search]';
    raiz.value?.querySelector<HTMLInputElement>(campo)?.focus();
  },
);
</script>

<template>
  <div ref="raiz" class="space-y-3">
    <LectorDeCodigos :deshabilitado="enviando" :pausado="enviando || codigo !== ''" @leido="emit('leido', $event)" />

    <form class="print:hidden" role="search" @submit.prevent="alEnviarLaBusqueda">
      <CampoTexto
        v-model="busqueda"
        etiqueta="Código o nombre"
        tipo="search"
        sin-correccion
        placeholder="Escriba o lea el código y presione Enter"
        ayuda="También filtra la lista de abajo."
      />
    </form>

    <p
      v-if="ultima"
      role="status"
      class="rounded-lg bg-campo-100 px-3 py-2 text-sm text-campo-900 dark:bg-campo-900 dark:text-campo-100"
    >
      Anotado: <strong>{{ ultima.nombre }}</strong
      ><template v-if="ultima.lote"> (lote {{ ultima.lote }})</template> — {{ ultima.cantidad }} {{ ultima.unidad }}.
      <template v-if="ultima.agregada"> No estaba en la lista: se agregó con existencia esperada 0.</template>
    </p>

    <TarjetaBase v-if="codigo" class="space-y-3" role="group" aria-label="Lectura en curso">
      <SelectorDeLoteDeConteo
        v-if="articulo && !elegida"
        :articulo="articulo"
        :candidatas="candidatas"
        :lotes="lotes"
        @elegir="emit('elegir', $event)"
        @elegir-lote="emit('elegirLote', $event)"
        @otro-lote="emit('otroLote')"
      />
      <form v-if="!articulo || elegida" class="space-y-3" novalidate @submit.prevent="emit('guardar')">
        <div v-if="elegida">
          <p class="font-semibold">{{ elegida.articuloNombre }}</p>
          <p class="text-sm text-tierra-600 dark:text-tierra-300">
            {{ elegida.articuloCodigo }}<template v-if="elegida.loteCodigo"> · lote {{ elegida.loteCodigo }}</template>
          </p>
          <p v-if="elegida.contado !== null" class="mt-1 text-sm">
            Ya contado: {{ sinCerosFinales(elegida.contado) }} {{ elegida.unidadBaseNombre }}. Lo que anote reemplaza
            esa cantidad.
          </p>
        </div>
        <p v-else role="note" class="text-sm">
          El código <strong>{{ codigo }}</strong> no está en la lista de este conteo. Si es un artículo de la bodega,
          escriba cuánto hay y se agregará; si no, cancele y revise el código.
        </p>
        <CampoTexto
          v-model="cantidad"
          :etiqueta="elegida ? `Cantidad contada (${elegida.unidadBaseNombre})` : 'Cantidad contada'"
          :revisar="errorDeCantidad"
          modo-de-entrada="decimal"
          sin-correccion
          requerido
          :error="errores.cantidad ?? errores.codigo"
        />
        <div class="flex gap-2">
          <BotonBase tipo="submit" class="flex-1" :cargando="enviando">Anotar</BotonBase>
          <BotonBase variante="secundario" :deshabilitado="enviando" @click="emit('cancelar')">Cancelar</BotonBase>
        </div>
      </form>
    </TarjetaBase>
  </div>
</template>
