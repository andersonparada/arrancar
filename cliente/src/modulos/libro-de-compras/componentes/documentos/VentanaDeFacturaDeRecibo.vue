<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { resumenDeLaFactura, textoDelDte, type EdicionDeFactura } from '../../composables/documentos/factura-de-recibo';
import type { PreguntaFiscal, RespuestasFiscales } from '../../composables/documentos/preguntas-fiscales';
import type { DocumentoEnLista } from '../../servicios/documentos.api';
import type { DteRecibido } from '../../servicios/dte-recibidos.api';
import type { FacturaDeReciboAnotada } from '../../servicios/respaldo-de-recibos.api';
import { FACTURA_DE_RECIBO as TEXTOS } from '../../textos-de-respaldo';
import PreguntasDeDatosFiscales from '../registro/PreguntasDeDatosFiscales.vue';
import CamposDeFacturaDeRecibo from './CamposDeFacturaDeRecibo.vue';
import OtrosRecibosDeLaFactura from './OtrosRecibosDeLaFactura.vue';

const props = defineProps<{
  abierta: boolean;
  /** Lo que el recibo dice: proveedor y total, para compararlo con el papel. */
  descripcion: string;
  dtes: DteRecibido[];
  /** Los demás recibos sin factura del proveedor y lo que suman los escogidos con este. */
  otros: DocumentoEnLista[];
  suma: string;
  preguntas: PreguntaFiscal[];
  revision: FacturaDeReciboAnotada | null;
  problema: string | null;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; escoger: [dte: DteRecibido]; revisar: []; confirmar: [] }>();
const edicion = defineModel<EdicionDeFactura>('edicion', { required: true });
const respuestas = defineModel<RespuestasFiscales>('respuestas', { required: true });

const opciones = computed(() => [
  { valor: '', texto: TEXTOS.escribir },
  ...props.dtes.map((dte) => ({ valor: dte.autorizacionFel, texto: textoDelDte(dte) })),
]);
const escogido = computed(() =>
  props.dtes.some((dte) => dte.autorizacionFel === edicion.value.autorizacionFel) ? edicion.value.autorizacionFel : '',
);
function escoger(autorizacion?: string | null): void {
  const dte = props.dtes.find((uno) => uno.autorizacionFel === autorizacion);
  if (dte) emit('escoger', dte);
}
// Lo que respondió el servidor queda al final del formulario: se lleva a la vista.
const respuesta = useTemplateRef<HTMLElement>('respuesta');
watch(
  () => [props.problema, props.revision],
  () => respuesta.value?.scrollIntoView?.({ block: 'nearest' }),
  { flush: 'post' },
);
const enviar = () => (props.revision ? emit('confirmar') : emit('revisar'));
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="TEXTOS.titulo" @cerrar="emit('cerrar')">
    <form id="form-factura-de-recibo" class="space-y-4" novalidate @submit.prevent="enviar">
      <p class="text-sm font-medium">{{ descripcion }}</p>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ TEXTOS.explicacion }}</p>
      <OtrosRecibosDeLaFactura
        v-if="otros.length > 0"
        v-model="edicion.otrosRecibos"
        :recibos="otros"
        :suma="suma"
        :total="edicion.total"
      />
      <CampoSelector
        v-if="dtes.length > 0"
        :model-value="escogido"
        :etiqueta="TEXTOS.escogerDte"
        :ayuda="TEXTOS.ayudaDte"
        :opciones="opciones"
        @update:model-value="escoger"
      />
      <CamposDeFacturaDeRecibo v-model="edicion" :errores="errores" />
      <PreguntasDeDatosFiscales v-if="preguntas.length > 0" v-model="respuestas" :preguntas="preguntas" />
      <div ref="respuesta">
        <p
          v-if="problema"
          role="alert"
          class="rounded-lg bg-red-100 p-3 text-sm text-red-900 dark:bg-red-950 dark:text-red-200"
        >
          {{ problema }}
        </p>
        <div v-if="revision" role="status" class="rounded-lg bg-campo-100 p-3 text-sm dark:bg-campo-900">
          <p class="font-medium">Al confirmar:</p>
          <ul class="mt-1 list-disc space-y-1 pl-5">
            <li v-for="linea in resumenDeLaFactura(revision, 1 + edicion.otrosRecibos.length)" :key="linea">
              {{ linea }}
            </li>
            <li v-for="aviso in revision.avisos" :key="aviso" class="font-medium">{{ aviso }}</li>
          </ul>
        </div>
      </div>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-factura-de-recibo" :cargando="enviando">
        {{ revision ? TEXTOS.confirmar : TEXTOS.revisar }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
