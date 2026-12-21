<script setup lang="ts">
import { Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import { textoDeLaConstancia } from '../composables/descuentos/abono-de-descuento';
import { usarConstanciaDeAbono } from '../composables/descuentos/usar-constancia-de-abono';
import { VENTANAS_PLANILLA } from '../textos';

const props = defineProps<{ descuentoId: string; abonoId: string }>();
const { constancia, cargando, persona } = usarConstanciaDeAbono(props.descuentoId, props.abonoId);
const imprimir = (): void => window.print();
const volver = { texto: `Volver a ${VENTANAS_PLANILLA.descuentos.titulo}`, ruta: { name: 'planilla.descuentos' } };
</script>

<template>
  <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="!constancia" titulo="Constancia de abono" :volver="volver" />
  <div v-else class="space-y-4">
    <EncabezadoPagina titulo="Constancia de abono" class="print:hidden" :volver="volver">
      <BotonBase variante="secundario" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
    </EncabezadoPagina>
    <p
      v-if="constancia.abono.estado === 'anulado'"
      class="rounded-xl bg-red-50 p-3 text-sm text-red-700 print:text-base dark:bg-red-950/40 dark:text-red-200"
      role="alert"
    >
      Este abono está anulado: la constancia no vale.
    </p>
    <article
      class="space-y-4 rounded-2xl bg-white p-4 text-sm ring-1 ring-tierra-200 dark:bg-tierra-800 dark:ring-tierra-700 print:p-0 print:ring-0 print:text-base"
    >
      <EncabezadoDeImpresion titulo="Constancia de abono en efectivo" :lineas="[]" />
      <p
        v-for="linea in textoDeLaConstancia({ abono: constancia.abono, descuento: constancia.descuento, persona })"
        :key="linea"
      >
        {{ linea }}
      </p>
      <div class="grid grid-cols-1 gap-10 pt-10 sm:grid-cols-2">
        <div class="border-t border-tierra-500 pt-1 text-center">Firma o huella de quien recibió</div>
        <div class="border-t border-tierra-500 pt-1 text-center">Firma de {{ persona }}</div>
      </div>
    </article>
  </div>
</template>
