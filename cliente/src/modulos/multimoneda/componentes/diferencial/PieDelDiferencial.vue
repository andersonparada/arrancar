<script setup lang="ts">
import { formatearFecha, formatearTipoDeCambio } from '@/modulos/core/utilidades/formato';
import type { ReporteDelDiferencial } from '../../servicios/diferencial.api';

/** Avisos, tipos de cierre por moneda, fuente y la leyenda fiscal: lo que acompaña a toda copia impresa. */
defineProps<{ reporte: ReporteDelDiferencial }>();
</script>

<template>
  <footer class="space-y-2 text-xs text-tierra-600 dark:text-tierra-300">
    <ul v-if="reporte.avisos.length" class="space-y-1 text-sm text-trigo-800 dark:text-trigo-300" role="status">
      <li v-for="aviso in reporte.avisos" :key="aviso">{{ aviso }}</li>
    </ul>
    <p v-if="reporte.tiposDeCierre.length">
      Tipos de cierre:
      <span v-for="(tipo, indice) in reporte.tiposDeCierre" :key="tipo.moneda">
        {{ indice ? ' · ' : '' }}{{ tipo.moneda }} Q {{ formatearTipoDeCambio(tipo.referencia) }} ({{
          formatearFecha(tipo.fechaDelTipo)
        }})
      </span>
    </p>
    <p>Fuente: {{ reporte.fuente }}.</p>
    <p>{{ reporte.leyendaFiscal }}</p>
  </footer>
</template>
