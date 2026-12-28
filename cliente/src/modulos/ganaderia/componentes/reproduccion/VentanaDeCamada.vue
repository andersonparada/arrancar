<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import { opcionesDeLotesPorCabezas } from '../../composables/cabezas/lotes-por-cabezas';
import type { EdicionDeCamada } from '../../composables/reproduccion/edicion-de-camada';
import { loteParaLosLechones } from '../../composables/reproduccion/lotes-de-camada';
import type { Lote } from '../../servicios/lotes.api';
import BotonDeCrearLote from './BotonDeCrearLote.vue';
import MasDeLaCamada from './MasDeLaCamada.vue';

/** El parto de una cerda: cuántos nacieron vivos y en qué lote quedan; la cerda, el día y el lote único ya vienen. */
defineProps<{ errores: Record<string, string>; enviando: boolean; unidad: string }>();
const emit = defineEmits<{ cerrar: []; guardar: []; loteCreado: [lote: Lote] }>();
const edicion = defineModel<EdicionDeCamada>({ required: true });

const lotes = computed(() => opcionesDeLotesPorCabezas(edicion.value.lotes));
const inicial = computed(() => {
  const { cerda, madre, fecha } = edicion.value;
  return cerda && madre ? loteParaLosLechones(cerda, madre.rotulo, fecha) : null;
});
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="`Parto${edicion.madre ? ` · ${edicion.madre.rotulo}` : ''}`"
    @cerrar="emit('cerrar')"
  >
    <form id="form-camada" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoTexto
        v-model="edicion.criasVivas"
        etiqueta="Nacidos vivos"
        modo-de-entrada="numeric"
        autocompletar="off"
        requerido
        :error="errores.criasVivas || errores.madreId"
      />
      <p v-if="!edicion.cerda" class="text-sm text-tierra-500" role="status">Buscando los lotes…</p>
      <template v-else>
        <CampoSelector
          v-if="lotes.length"
          v-model="edicion.loteId"
          etiqueta="Lote de los lechones"
          :opciones="lotes"
          ayuda="Si ya había entrado estos lechones a mano en el lote, anule antes esa entrada: aquí se suman."
          :error="errores.loteId"
        />
        <p v-else class="text-sm" role="status">
          No hay un lote de cerdos abierto en {{ edicion.cerda.fincaNombre }} para esta cerda.
          <span v-if="errores.loteId" class="block text-red-700 dark:text-red-400">{{ errores.loteId }}</span>
        </p>
      </template>
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Día del parto"
        tipo="date"
        :maximo="hoyEnIso()"
        requerido
        :error="errores.fecha"
      />
      <MasDeLaCamada v-model="edicion" :errores="errores" :unidad="unidad" />
    </form>
    <BotonDeCrearLote v-if="inicial" class="mt-3" :inicial="inicial" @creado="emit('loteCreado', $event)" />
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-camada" :cargando="enviando">Anotar el parto</BotonBase>
    </template>
  </VentanaModal>
</template>
