<script setup lang="ts">
import { computed } from 'vue';
import { usarPagoDesdeLasDeudas } from '../../composables/dinero-guardado/paga-desde-las-deudas';
import type { TipoDeAjuste } from '../../servicios/tipos-de-dinero-guardado';
import { TEXTOS_DE_AJUSTE, textoAntesDeFaltante } from '../../textos-de-dinero-guardado';

/** Lo que conviene saber de cada explicación antes de guardarla. */
defineProps<{ tipo: TipoDeAjuste }>();
const { pagaDesdeLasDeudas } = usarPagoDesdeLasDeudas();
const notas = computed<Record<TipoDeAjuste, string[]>>(() => ({
  faltante: [textoAntesDeFaltante(pagaDesdeLasDeudas()), TEXTOS_DE_AJUSTE.faltante, TEXTOS_DE_AJUSTE.perdida],
  sobrante: [TEXTOS_DE_AJUSTE.sobrante],
  dinero_del_dueno: [TEXTOS_DE_AJUSTE.dineroDelDueno],
  saldo_inicial: [TEXTOS_DE_AJUSTE.saldoInicial],
}));
</script>

<template>
  <div class="space-y-1.5 rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="note">
    <p v-for="nota in notas[tipo]" :key="nota">{{ nota }}</p>
  </div>
</template>
