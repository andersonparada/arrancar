<script setup lang="ts">
import { Printer } from 'lucide-vue-next';
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import { textoDeLaConstancia } from '../composables/descuentos/constancia-de-abono';
import { usarConstanciaDeAbono } from '../composables/descuentos/usar-constancia-de-abono';
import { VENTANAS_PLANILLA } from '../textos';

const props = defineProps<{ descuentoId: string; abonoId: string }>();
const { constancia, cargando, persona, imprimible, firmas } = usarConstanciaDeAbono(props.descuentoId, props.abonoId);
const titulo = computed(() =>
  constancia.value?.abono.tipo === 'reintegro' ? 'Constancia de devolución' : 'Constancia de abono',
);
const imprimir = (): void => window.print();
const volver = { texto: `Volver a ${VENTANAS_PLANILLA.descuentos.titulo}`, ruta: { name: 'planilla.descuentos' } };
</script>

<template>
  <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="!constancia" :titulo="titulo" :volver="volver" />
  <div v-else class="space-y-4">
    <EncabezadoPagina :titulo="titulo" class="print:hidden" :volver="volver">
      <BotonBase v-if="imprimible()" variante="secundario" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
    </EncabezadoPagina>
    <p
      v-if="constancia.abono.estado === 'anulado'"
      class="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-200"
      role="alert"
    >
      Está anulado: la constancia no vale y no se imprime.
    </p>
    <p v-else-if="!imprimible()" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="alert">
      No se pudo traer el nombre de la persona que devolvió el dinero. Vuelva a abrir la constancia; sin su nombre no se
      imprime.
    </p>
    <article
      v-if="imprimible()"
      class="space-y-4 rounded-2xl bg-white p-4 text-sm ring-1 ring-tierra-200 dark:bg-tierra-800 dark:ring-tierra-700 print:p-0 print:ring-0 print:text-base"
    >
      <EncabezadoDeImpresion :titulo="`${titulo} en efectivo`" :lineas="[]" />
      <p
        v-for="linea in textoDeLaConstancia({
          abono: constancia.abono,
          descuento: constancia.descuento,
          persona: persona(),
        })"
        :key="linea"
      >
        {{ linea }}
      </p>
      <div class="grid grid-cols-1 gap-10 pt-10 sm:grid-cols-2">
        <div v-for="firma in firmas()" :key="firma" class="border-t border-tierra-500 pt-1 text-center">
          {{ firma }}
        </div>
      </div>
    </article>
  </div>
</template>
