<script setup lang="ts">
import type { TipoDeAjuste } from '../../servicios/tipos-de-dinero-guardado';
import { TEXTOS_DE_AJUSTE } from '../../textos-de-dinero-guardado';

/** Lo que conviene saber de cada explicación antes de guardarla. */
defineProps<{ tipo: TipoDeAjuste }>();
const NOTAS: Record<TipoDeAjuste, string[]> = {
  faltante: [TEXTOS_DE_AJUSTE.antesDeFaltante, TEXTOS_DE_AJUSTE.faltante, TEXTOS_DE_AJUSTE.perdida],
  sobrante: [TEXTOS_DE_AJUSTE.sobrante],
  dinero_del_dueno: [TEXTOS_DE_AJUSTE.dineroDelDueno],
  saldo_inicial: [TEXTOS_DE_AJUSTE.saldoInicial],
};
</script>

<template>
  <div class="space-y-1.5 rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="note">
    <p v-for="nota in NOTAS[tipo]" :key="nota">{{ nota }}</p>
  </div>
</template>
