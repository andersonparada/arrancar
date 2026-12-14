<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { numeroDeContrato, type EdicionDeRenta } from '../../composables/renta/edicion-de-renta';
import { OPCIONES_DE_DESTINO_DE_RENTA } from '../../composables/renta/opciones-de-renta';

/** Devengar la renta en especie de un mes: cantidad × valor de mercado, a un ciclo o a la bolsa, con el resumen de lo que va a pasar. */
defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  falta: string | null;
  resumen: string;
  meses: OpcionDeRegistro[];
  ciclos: OpcionDeRegistro[];
  rubros: OpcionDeRegistro[];
  articulos: OpcionDeRegistro[];
}>();
const emit = defineEmits<{ cerrar: []; devengar: [] }>();
const edicion = defineModel<EdicionDeRenta>({ required: true });
const unidad = computed(() => edicion.value.contrato?.unidadDeEspecie ?? 'unidades');
const encabezado = computed(() => {
  const contrato = edicion.value.contrato;
  return contrato ? `Contrato ${numeroDeContrato(contrato)} · ${contrato.contraparte}` : '';
});
const ayudaDeCantidad = computed(() =>
  edicion.value.contrato?.formaDeRenta === 'especie_porcentaje'
    ? 'La renta es un porcentaje de la cosecha: escriba lo que de verdad se debe este mes.'
    : 'Es lo pactado para el período; corríjala si este mes se debe otra cantidad.',
);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Devengar la renta en especie" @cerrar="emit('cerrar')">
    <form id="form-renta" class="space-y-4" @submit.prevent="emit('devengar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ encabezado }}</p>
      <CampoSelector v-model="edicion.mes" etiqueta="Mes" :opciones="meses" requerido :error="errores.mes" />
      <CampoSelector v-model="edicion.destino" etiqueta="Cargar" :opciones="OPCIONES_DE_DESTINO_DE_RENTA" requerido />
      <CampoSelector
        v-if="edicion.destino === 'ciclo'"
        v-model="edicion.cicloId"
        etiqueta="Ciclo"
        :opciones="ciclos"
        requerido
        :error="errores.cicloId"
      />
      <p
        v-if="edicion.destino === 'ciclo' && ciclos.length <= 1"
        class="text-sm text-amber-800 dark:text-amber-300"
        role="note"
      >
        No hay ciclos abiertos sobre las parcelas de este contrato. Cree el ciclo primero, o cargue la renta a la bolsa
        común.
      </p>
      <CampoSelector v-model="edicion.rubroId" etiqueta="Rubro" :opciones="rubros" requerido :error="errores.rubroId" />
      <CampoSelector
        v-model="edicion.articuloId"
        etiqueta="Artículo con el que se paga"
        :opciones="articulos"
        requerido
        :error="errores.articuloId"
      />
      <CampoTexto
        v-model="edicion.cantidad"
        :etiqueta="`Cantidad (${unidad})`"
        modo-de-entrada="decimal"
        requerido
        :ayuda="ayudaDeCantidad"
        :error="errores.cantidad"
      />
      <CampoTexto
        v-model="edicion.valorUnitario"
        etiqueta="Valor de mercado de una unidad (Q)"
        modo-de-entrada="decimal"
        requerido
        ayuda="El precio al que se vendería hoy. El costo es cantidad por este valor."
        :error="errores.valorUnitario"
      />
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones"
        multilinea
        contar
        :longitud-maxima="300"
        :error="errores.observaciones"
      />
      <p v-if="resumen" class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">{{ resumen }}</p>
      <p v-else-if="falta" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">{{ falta }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-renta" :cargando="enviando" :deshabilitado="!!falta">Devengar</BotonBase>
    </template>
  </VentanaModal>
</template>
