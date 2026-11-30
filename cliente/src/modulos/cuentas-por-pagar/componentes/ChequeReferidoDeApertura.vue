<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { opcionesDeChequesDeApertura } from '../composables/pagos/cheques-de-apertura';
import type { ChequeDeApertura } from '../servicios/tipos-de-pagos';

/**
 * Con la cuenta de apertura, el cheque en circulación de la carga inicial con que se pagó lo mismo. Es opcional y solo
 * informativo: no cambia saldos; sirve para que, si ese cheque se anula, la bandeja proponga «esta factura ya estaba
 * cargada». No se puede corregir después.
 */
const props = defineProps<{ cheques: ChequeDeApertura[]; error?: string }>();
const elegido = defineModel<string>({ default: '' });
const opciones = computed(() => opcionesDeChequesDeApertura(props.cheques, 'No sé cuál fue / no hubo cheque'));
</script>

<template>
  <div class="space-y-1">
    <CampoSelector
      v-model="elegido"
      etiqueta="Cheque de apertura con que se pagó (opcional)"
      :opciones="opciones"
      :error="error"
    />
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Solo informativo: no cambia ningún saldo. Si ese cheque se anula después, Cuentas por pagar le propondrá que esta
      factura ya estaba cargada. Escójalo ahora: no se podrá corregir luego.
    </p>
  </div>
</template>
