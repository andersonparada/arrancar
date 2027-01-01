<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { cantidad, cantidadDeLinea } from '../../composables/ordenes/detalles-de-orden';
import { LOTE_NUEVO, type RenglonRecibido } from '../../composables/recepciones/edicion-de-recepcion';
import type { LineaPorRecibir } from '../../servicios/recepciones.api';

const props = defineProps<{ linea: LineaPorRecibir; errorDeLote?: string }>();
const renglon = defineModel<RenglonRecibido>({ required: true });

const lotes = computed(() => [
  ...props.linea.lotes.map((lote) => ({ valor: lote.id, texto: lote.codigo })),
  { valor: LOTE_NUEVO, texto: 'Un lote nuevo' },
]);
const etiqueta = computed(() => (props.linea.tipo === 'servicio' ? '¿Cuánto se hizo?' : '¿Cuánto llegó?'));
</script>

<template>
  <TarjetaBase>
    <fieldset class="flex flex-col gap-3">
      <legend class="font-medium wrap-break-word">{{ linea.descripcion }}</legend>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Pidió {{ cantidadDeLinea(linea)
        }}<template v-if="Number(linea.recibida) > 0"> · ya llegaron {{ cantidad(linea.recibida) }}</template>
      </p>
      <CampoTexto
        v-model="renglon.cantidad"
        :etiqueta="etiqueta"
        modo-de-entrada="decimal"
        :ayuda="Number(linea.pendiente) > 0 ? `Faltan ${cantidad(linea.pendiente)}.` : undefined"
      />
      <template v-if="linea.manejaLotes">
        <CampoSelector v-model="renglon.loteId" etiqueta="Lote" :opciones="lotes" />
        <template v-if="renglon.loteId === LOTE_NUEVO">
          <CampoTexto
            v-model="renglon.codigoDeLote"
            etiqueta="Número de lote"
            :longitud-maxima="40"
            :error="errorDeLote"
          />
          <CampoTexto v-if="linea.pideVencimiento" v-model="renglon.vencimiento" etiqueta="Vence" tipo="date" />
        </template>
      </template>
      <DetallePlegable>
        <summary class="cursor-pointer py-2 text-sm font-medium">Algo no se aceptó</summary>
        <CampoTexto
          v-model="renglon.cantidadRechazada"
          etiqueta="Cuánto se devolvió al recibir"
          modo-de-entrada="decimal"
          ayuda="Llegó mal y no se recibió. No cuenta como recibido."
        />
      </DetallePlegable>
    </fieldset>
  </TarjetaBase>
</template>
