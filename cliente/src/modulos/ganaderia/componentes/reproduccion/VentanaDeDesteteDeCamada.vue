<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import {
  avisoDeLechonesSinMuerte,
  pideMotivo,
  resumenDelDestete,
  type EdicionDeDesteteDeCamada,
} from '../../composables/reproduccion/edicion-de-destete-de-camada';
import { fincaYDuenoDelLote, loteParaLosLechones } from '../../composables/reproduccion/lotes-de-camada';
import type { Lote } from '../../servicios/lotes.api';
import BotonDeCrearLote from './BotonDeCrearLote.vue';
import LotesDelDestete from './LotesDelDestete.vue';
import SelectorDeOpciones from './SelectorDeOpciones.vue';

/** El destete de una camada: cuántos destetó y dónde quedan; el peso, si hay báscula, en «Más». */
defineProps<{ errores: Record<string, string>; enviando: boolean; unidad: string }>();
const emit = defineEmits<{ cerrar: []; guardar: []; loteCreado: [lote: Lote] }>();
const edicion = defineModel<EdicionDeDesteteDeCamada>({ required: true });
const MOTIVOS = [
  { valor: 'murieron' as const, texto: 'Murieron todos' },
  { valor: 'vendidos_o_pasados' as const, texto: 'Ya los vendí o los pasé' },
];

const sinMuerte = computed(() => avisoDeLechonesSinMuerte(edicion.value));
const resumen = computed(() => resumenDelDestete(edicion.value));
const inicial = computed(() => {
  const { camada, lotes, fecha, loteDeOrigenId, cabezas } = edicion.value;
  const origen = lotes.find((lote) => lote.id === loteDeOrigenId);
  if (!camada || !origen || pideMotivo(cabezas)) return null;
  return loteParaLosLechones(fincaYDuenoDelLote(origen), camada.madre.rotulo, fecha);
});
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="`Destete${edicion.camada ? ` · ${edicion.camada.madre.rotulo}` : ''}`"
    @cerrar="emit('cerrar')"
  >
    <form id="form-destete-de-camada" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoTexto
        v-model="edicion.cabezas"
        etiqueta="Cuántos destetó"
        modo-de-entrada="numeric"
        autocompletar="off"
        ayuda="Si no queda ninguno, escriba 0. Si los va a vender hoy, anote primero el destete y después la venta."
        requerido
        :error="errores.cabezas"
      />
      <p v-if="edicion.camada" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
        Nacieron {{ edicion.camada.nacidosVivos }} vivos.
        <span v-if="edicion.enElLote !== null">En el lote hay {{ edicion.enElLote }} lechones.</span>
      </p>
      <SelectorDeOpciones
        v-if="pideMotivo(edicion.cabezas)"
        v-model="edicion.sinDestetados"
        leyenda="¿Qué pasó con los lechones?"
        nombre="motivo-sin-destetados"
        :opciones="MOTIVOS"
        :error="errores.sinDestetados"
      />
      <p
        v-if="sinMuerte"
        class="rounded-xl bg-trigo-50 p-3 text-sm text-trigo-900 dark:bg-trigo-900/30 dark:text-trigo-100"
        role="alert"
      >
        {{ sinMuerte }}
      </p>
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Día del destete"
        tipo="date"
        :maximo="hoyEnIso()"
        requerido
        :error="errores.fecha"
      />
      <LotesDelDestete v-if="!pideMotivo(edicion.cabezas)" v-model="edicion" :errores="errores" :unidad="unidad" />
      <p v-if="resumen" class="rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">{{ resumen }}</p>
    </form>
    <BotonDeCrearLote v-if="inicial" class="mt-3" :inicial="inicial" @creado="emit('loteCreado', $event)" />
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-destete-de-camada" :cargando="enviando">Anotar el destete</BotonBase>
    </template>
  </VentanaModal>
</template>
