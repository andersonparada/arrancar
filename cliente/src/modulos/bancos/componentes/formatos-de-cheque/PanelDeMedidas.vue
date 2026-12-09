<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { Capa } from '../../composables/formatos-de-cheque/capas-del-formato';
import type { LadoDelPapel } from '../../composables/formatos-de-cheque/limites-del-papel';
import type { LugarDelEditor, PropiedadesDelCampo } from '../../composables/formatos-de-cheque/lugares-del-editor';
import type { MedidaDelCampo } from '../../composables/formatos-de-cheque/movimiento-de-campos';
import {
  NOMBRE_DE_CAPA,
  NOMBRE_DE_MEDIDA,
  textoDeFueraDelPapel,
  textoDeUsarElDeAbajo,
  UNIDAD_DE_MEDIDA,
} from '../../composables/formatos-de-cheque/textos-del-editor';
import type { Alineacion, CampoAlineable } from '../../servicios/tipos-de-formatos-de-cheque';
import MedidaDelPanel from './MedidaDelPanel.vue';

/** El campo tal como está en el formato (los de leyenda traen `preimpreso`). */
export type CampoDelPanel = CampoAlineable & { preimpreso?: boolean };

/**
 * Las medidas escritas del campo elegido (el panel del editor): izquierda, arriba, ancho y letra, con lo que vale en la
 * capa de abajo, más «Se imprime», la alineación y las leyendas ya impresas. Todo cambio pasa por el editor, así se
 * puede deshacer.
 */
const props = defineProps<{
  lugar: LugarDelEditor;
  campo: CampoDelPanel | null;
  deAbajo: CampoDelPanel | null;
  capa: Capa;
  capaDeOrigen: Capa;
  soloLectura: boolean;
  lados: LadoDelPapel[];
}>();
const emit = defineEmits<{
  escribir: [medida: MedidaDelCampo, valor: number];
  quitar: [medida: MedidaDelCampo];
  usar: [usarlo: boolean];
  propiedad: [cambios: Partial<PropiedadesDelCampo>];
}>();

const ALINEACIONES: { valor: Alineacion; texto: string }[] = [
  { valor: 'izquierda', texto: 'A la izquierda' },
  { valor: 'centro', texto: 'Centrado' },
  { valor: 'derecha', texto: 'A la derecha' },
];
const medidas = computed<MedidaDelCampo[]>(() =>
  props.lugar.conLetra ? ['xMm', 'yMm', 'anchoMm', 'tamanoPt'] : ['xMm', 'yMm', 'anchoMm'],
);

/** El botón solo aparece si esa medida ya difiere de la de abajo. */
function textoDeQuitar(medida: MedidaDelCampo): string | null {
  const abajo = props.deAbajo?.[medida];
  if (!props.deAbajo || props.campo?.[medida] === abajo) return null;
  return textoDeUsarElDeAbajo(props.capa, abajo, UNIDAD_DE_MEDIDA[medida]);
}
</script>

<template>
  <fieldset class="space-y-3 rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700" data-prueba="panel-de-medidas">
    <legend class="px-1 text-sm font-semibold">{{ lugar.etiqueta }}</legend>
    <p class="text-xs text-tierra-600 dark:text-tierra-300">Su posición sale de: {{ NOMBRE_DE_CAPA[capaDeOrigen] }}.</p>
    <CampoInterruptor
      v-if="lugar.opcional"
      :model-value="lugar.usado"
      :deshabilitado="soloLectura"
      etiqueta="Usar este campo"
      @update:model-value="emit('usar', $event)"
    />
    <template v-if="campo">
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MedidaDelPanel
          v-for="medida in medidas"
          :key="medida"
          :etiqueta="`${NOMBRE_DE_MEDIDA[medida]} (${UNIDAD_DE_MEDIDA[medida]})`"
          :valor="campo[medida]"
          :usar-de-abajo="textoDeQuitar(medida)"
          :solo-lectura="soloLectura"
          :ayuda="medida === 'tamanoPt' && campo.tamanoPt === undefined ? 'Vacío: la del formato.' : undefined"
          @escribir="emit('escribir', medida, $event)"
          @quitar="emit('quitar', medida)"
        />
      </div>
      <p
        v-if="lados.length"
        class="rounded-lg bg-red-50 p-2 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
        role="alert"
      >
        {{ textoDeFueraDelPapel(lados) }} Muévalo hacia dentro: el sistema no deja guardar un campo fuera del papel.
      </p>
      <CampoSelector
        v-if="lugar.conAlineacion"
        :model-value="campo.alineacion ?? 'izquierda'"
        etiqueta="Alineación del texto"
        :opciones="ALINEACIONES"
        :deshabilitado="soloLectura"
        @update:model-value="$event && emit('propiedad', { alineacion: $event })"
      />
      <CampoInterruptor
        v-if="lugar.conLetra"
        :model-value="campo.visible"
        :deshabilitado="soloLectura"
        etiqueta="Se imprime"
        @update:model-value="emit('propiedad', { visible: $event })"
      />
      <CampoInterruptor
        v-if="lugar.conPreimpreso"
        :model-value="campo.preimpreso ?? false"
        :deshabilitado="soloLectura"
        etiqueta="Ya viene impreso en el formulario"
        descripcion="El sistema no la vuelve a imprimir; si el cheque se emitió sin esa condición, se avisa antes de imprimir."
        @update:model-value="emit('propiedad', { preimpreso: $event })"
      />
    </template>
    <p v-else class="text-sm text-tierra-600 dark:text-tierra-300">
      Este campo no se usa. Enciéndalo arriba para ponerlo en el papel.
    </p>
  </fieldset>
</template>
