<script setup lang="ts">
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import {
  AVISO_DE_REGIMEN_CORREGIDO,
  conRegimenCorregido,
  costoPorFacturarDe,
  ETIQUETAS_DE_FACTURA,
  textoDeLaRespuesta,
  TONO_DE_FACTURA,
} from '../../composables/ajustes/factura-del-faltante';
import type { Ajuste, LineaDeAjuste } from '../../servicios/ajustes.api';

/** El estado de la factura de un faltante marcado: qué se respondió, quién y lo que falta por facturar. */
defineProps<{ ajuste: Ajuste; linea: LineaDeAjuste }>();
</script>

<template>
  <div v-if="linea.requiereFactura || linea.factura.resueltaEn" class="mt-2 space-y-1 text-sm">
    <InsigniaBase :tono="TONO_DE_FACTURA[linea.factura.estado]">
      {{ ETIQUETAS_DE_FACTURA[linea.factura.estado] }}
    </InsigniaBase>
    <p v-if="textoDeLaRespuesta(linea)" class="text-tierra-600 dark:text-tierra-300">{{ textoDeLaRespuesta(linea) }}</p>
    <p v-if="costoPorFacturarDe(linea) && linea.factura.estado === 'pendiente'">{{ costoPorFacturarDe(linea) }}</p>
    <p v-if="conRegimenCorregido(ajuste, linea)" role="status" class="text-red-700 dark:text-red-300">
      {{ AVISO_DE_REGIMEN_CORREGIDO }}
    </p>
  </div>
</template>
