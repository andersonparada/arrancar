<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { usarDocumentacionDeIntereses } from '../../composables/intereses/usar-acciones-de-intereses';
import type { DocumentoDeInteres } from '../../servicios/tipos-de-intereses';

/** Cobrar el interés: se elige el documento ya emitido y se dice cuánto corresponde a cada cargo. */
const props = defineProps<{
  documentacion: ReturnType<typeof usarDocumentacionDeIntereses>;
  documentos: DocumentoDeInteres[];
}>();
const edicion = defineModel<{ documentoId: string; importes: Record<string, string> }>({ required: true });
const opciones = computed(() => [
  { valor: '', texto: 'Elija el documento' },
  ...props.documentos.map((d) => ({
    valor: d.id,
    texto: `${d.documento} · ${formatearFecha(d.fechaEmision)} · ${formatearMonto(d.total)}`,
  })),
]);
</script>

<template>
  <VentanaModal
    :abierta="documentacion.abierta"
    titulo="Cobrar el interés con un documento"
    ancha
    @cerrar="documentacion.cerrar()"
  >
    <form id="form-de-documentacion" class="space-y-4" novalidate @submit.prevent="documentacion.guardar">
      <p class="text-sm" role="note">
        Primero registre el documento del interés como registra cualquier otro, y elíjalo aquí. Lo cobrado así no vuelve
        a generar interés.
      </p>
      <CampoSelector v-model="edicion.documentoId" etiqueta="Documento del interés" :opciones="opciones" />
      <p v-if="documentos.length === 0" class="text-sm font-medium text-trigo-700 dark:text-trigo-300">
        No hay ningún documento de este cliente que pueda cobrar interés.
      </p>
      <template v-if="edicion.documentoId">
        <CampoTexto
          v-for="cargo in documentacion.cargos"
          :key="cargo.cargoId"
          v-model="edicion.importes[cargo.cargoId]"
          :etiqueta="`Interés de ${cargo.documento}`"
          :ayuda="`Pendiente ${formatearMonto(cargo.pendiente)}`"
        />
        <p v-if="documentacion.problema" class="text-sm font-medium text-red-700 dark:text-red-400" role="alert">
          {{ documentacion.problema }}
        </p>
      </template>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="documentacion.cerrar()">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="form-de-documentacion"
        :cargando="documentacion.enviando"
        :deshabilitado="!!documentacion.problema"
      >
        Cobrar el interés
      </BotonBase>
    </template>
  </VentanaModal>
</template>
