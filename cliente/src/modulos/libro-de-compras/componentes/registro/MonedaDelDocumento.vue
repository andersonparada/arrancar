<script setup lang="ts">
import { computed, watch } from 'vue';
import CampoDeMoneda from '@/modulos/core/componentes/CampoDeMoneda.vue';
import TipoDeCambioDeLaOperacion from '@/modulos/core/componentes/TipoDeCambioDeLaOperacion.vue';
import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';
import type { TipoVigenteDeLaOperacion } from '@/modulos/core/utilidades/tipo-de-la-operacion';
import type { EdicionDeDocumento } from '../../composables/documentos/edicion-de-documento';
import { llevaFacturaAfectada } from '../../composables/documentos/tipos-de-documento-sat';
import type { DocumentoEnLista } from '../../servicios/documentos.api';

/**
 * La moneda de la factura y su tipo de cambio (el de la fecha de emisión). Una nota sobre una factura del libro toma
 * la moneda de esa factura y no se cambia; una nota sobre una factura del sistema anterior es siempre en quetzales.
 * Los montos de las líneas se escriben en esta moneda.
 */
const props = defineProps<{ facturas: DocumentoEnLista[]; errores: Record<string, string> }>();
const emit = defineEmits<{ resuelto: [tipo: TipoVigenteDeLaOperacion | null] }>();
const edicion = defineModel<EdicionDeDocumento>({ required: true });

const esNota = computed(() => llevaFacturaAfectada(edicion.value.tipoDte));
const delSistemaAnterior = computed(() => esNota.value && edicion.value.origenDeLaFactura === 'anterior');
const afectada = computed(() =>
  esNota.value && !delSistemaAnterior.value
    ? props.facturas.find(({ id }) => id === edicion.value.documentoAfectadoId)
    : undefined,
);

watch(
  [afectada, delSistemaAnterior],
  () => {
    if (delSistemaAnterior.value) edicion.value.moneda = MONEDA_BASE;
    else if (afectada.value) edicion.value.moneda = afectada.value.moneda;
  },
  { immediate: true },
);
</script>

<template>
  <div class="space-y-3">
    <CampoDeMoneda
      v-model="edicion.moneda"
      class="sm:max-w-xs"
      :admite="!delSistemaAnterior"
      :deshabilitado="!!afectada"
      :error="errores.moneda"
    />
    <p v-if="afectada" class="text-sm text-tierra-600 dark:text-tierra-300">
      La nota va en la misma moneda que la factura que corrige. Su tipo de cambio es el de su propia fecha de emisión.
    </p>
    <TipoDeCambioDeLaOperacion
      v-model:confirmar-tipo-anterior="edicion.confirmarTipoAnterior"
      :moneda="edicion.moneda"
      :fecha="edicion.fechaEmision"
      @resuelto="emit('resuelto', $event)"
    />
  </div>
</template>
