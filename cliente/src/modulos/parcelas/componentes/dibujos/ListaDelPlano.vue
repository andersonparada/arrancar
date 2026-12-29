<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { nombreDelUso } from '../../composables/dibujos/plano-de-finca';
import { areaAproximada } from '../../composables/dibujos/figura';
import type { AjustesDeSuperficie } from '../../composables/superficie/unidades-de-superficie';
import type { ParcelaDelPlano, PlanoDeLocalidad } from '../../servicios/dibujos.api';

/** Lo mismo que el plano, en texto: las dibujadas, las que faltan y lo que hay que revisar. */
defineProps<{
  parcelas: ParcelaDelPlano[];
  sinDibujo: PlanoDeLocalidad['sinDibujo'];
  avisos: PlanoDeLocalidad['avisos'];
  revisionIncompleta: boolean;
  ajustes: AjustesDeSuperficie;
}>();

const ficha = (parcelaId: string) => ({
  name: 'parcelas.parcelas.ficha',
  params: { parcelaId },
  query: { pestana: 'dibujo' },
});
const area = (p: ParcelaDelPlano, ajustes: AjustesDeSuperficie) =>
  areaAproximada(Number(p.areaCalculadaM2), p.margenM2 === null ? null : Number(p.margenM2), ajustes);
const enlace = 'font-medium text-campo-800 underline dark:text-campo-300';
</script>

<template>
  <div class="space-y-4 text-sm">
    <p v-if="revisionIncompleta" role="status" class="text-amber-800 dark:text-amber-300">
      No se revisaron todas las parcelas encimadas: el plano tiene demasiados puntos. Revise a la vista.
    </p>
    <section v-if="avisos.length" aria-labelledby="revisar-en-el-plano">
      <h2 id="revisar-en-el-plano" class="text-base font-semibold">Para revisar</h2>
      <ul class="list-disc pl-5 text-amber-800 dark:text-amber-300">
        <li v-for="aviso in avisos" :key="aviso.mensaje">
          <RouterLink :to="ficha(aviso.parcelaId)" class="underline">{{ aviso.mensaje }}</RouterLink>
        </li>
      </ul>
    </section>
    <section aria-labelledby="dibujadas-del-plano">
      <h2 id="dibujadas-del-plano" class="text-base font-semibold">En el plano ({{ parcelas.length }})</h2>
      <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
        <li v-for="p in parcelas" :key="p.parcelaId" class="py-2">
          <RouterLink :to="ficha(p.parcelaId)" :class="enlace">{{ p.codigo }} · {{ p.nombre }}</RouterLink>
          <p class="text-tierra-600 dark:text-tierra-300">
            {{ p.tipoNombre }} · {{ nombreDelUso(p.usoVigente) }} · {{ area(p, ajustes) }}
          </p>
        </li>
      </ul>
    </section>
    <section v-if="sinDibujo.length" aria-labelledby="sin-dibujar">
      <h2 id="sin-dibujar" class="text-base font-semibold">Sin dibujo ({{ sinDibujo.length }})</h2>
      <ul class="flex flex-wrap gap-x-4 gap-y-1">
        <li v-for="p in sinDibujo" :key="p.parcelaId">
          <RouterLink :to="ficha(p.parcelaId)" :class="enlace">{{ p.codigo }} · {{ p.nombre }}</RouterLink>
        </li>
      </ul>
    </section>
  </div>
</template>
