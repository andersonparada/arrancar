<script setup lang="ts">
import { computed, toRef, watch } from 'vue';
import { AlertTriangle } from 'lucide-vue-next';
import { usarTipoVigente } from '../composables/usar-tipo-vigente';
import { formatearTipoDeCambio } from '../utilidades/formato';
import { MONEDA_BASE } from '../utilidades/opciones-de-moneda';
import {
  avisoDelTipoAnterior,
  diferenciaConLaReferencia,
  requiereConfirmacion,
  textoDelTipo,
  tipoEscritoTrasLaConsulta,
  type TipoVigenteDeLaOperacion,
} from '../utilidades/tipo-de-la-operacion';
import BotonBase from './BotonBase.vue';
import CampoTexto from './CampoTexto.vue';

/**
 * El tipo de cambio de una operación en moneda extranjera. Por omisión es solo de lectura («Tipo de cambio: Q 7.64489
 * (Banguat, 20/11/2026)»); con `acordado` el operador puede escribir el tipo real, con la referencia al lado y la
 * diferencia en %. Si el tipo es de un día anterior porque faltó la publicación, pide marcar la confirmación
 * (`confirmarTipoAnterior`). `resuelto` avisa al formulario qué tipo rige (o `null` si no hay) para que decida si
 * se puede guardar. No aparece para quetzales.
 */
const props = defineProps<{ moneda: string; fecha: string; acordado?: boolean; error?: string }>();
const emit = defineEmits<{ resuelto: [tipo: TipoVigenteDeLaOperacion | null] }>();
const tipoEscrito = defineModel<string>('tipo', { default: '' });
const confirmado = defineModel<boolean>('confirmarTipoAnterior', { default: false });

const {
  tipo,
  cargando,
  error: errorDeConsulta,
  consultar,
} = usarTipoVigente(toRef(props, 'moneda'), toRef(props, 'fecha'));

const visible = computed(() => !!props.moneda && props.moneda !== MONEDA_BASE);
const texto = computed(() => (tipo.value ? textoDelTipo(tipo.value) : ''));
const aviso = computed(() => (tipo.value ? avisoDelTipoAnterior(tipo.value) : null));
const pideConfirmar = computed(() => !!tipo.value && requiereConfirmacion(tipo.value));
const sinTipo = computed(() => !!tipo.value && !tipo.value.utilizable);
const diferencia = computed(() =>
  props.acordado ? diferenciaConLaReferencia(tipoEscrito.value, tipo.value?.referencia ?? null) : null,
);

let referenciaAnterior: string | null = null;
watch(tipo, (nuevo) => {
  confirmado.value = false;
  if (props.acordado) {
    tipoEscrito.value = tipoEscritoTrasLaConsulta(tipoEscrito.value, referenciaAnterior, nuevo?.referencia ?? null);
    referenciaAnterior = nuevo?.referencia ?? referenciaAnterior;
  }
  emit('resuelto', nuevo?.utilizable ? nuevo : null);
});
</script>

<template>
  <div
    v-if="visible"
    class="space-y-2 rounded-lg bg-tierra-50 p-3 ring-1 ring-tierra-200 dark:bg-tierra-900 dark:ring-tierra-700"
  >
    <p v-if="cargando" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
      Consultando el tipo de cambio…
    </p>
    <div v-else-if="errorDeConsulta" class="flex flex-wrap items-center gap-2" role="alert">
      <p class="text-sm text-red-700 dark:text-red-400">{{ errorDeConsulta }}</p>
      <BotonBase variante="secundario" pequeno @click="consultar()">Reintentar</BotonBase>
    </div>
    <p v-else-if="sinTipo" class="text-sm font-medium text-red-700 dark:text-red-400" role="alert">{{ texto }}</p>
    <template v-else-if="tipo">
      <p class="text-sm font-medium" data-prueba="tipo-de-cambio">{{ texto }}</p>
      <div v-if="acordado" class="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
        <CampoTexto
          v-model="tipoEscrito"
          etiqueta="Tipo de cambio acordado"
          requerido
          :error="error"
          :ayuda="`Referencia: Q ${formatearTipoDeCambio(tipo.referencia)}`"
        />
        <p v-if="diferencia" class="pb-2 text-sm text-tierra-600 dark:text-tierra-300" aria-live="polite">
          Diferencia con la referencia: <strong>{{ diferencia }}</strong>
        </p>
      </div>
      <div v-if="aviso" class="flex items-start gap-2 text-sm text-amber-800 dark:text-amber-300" role="alert">
        <AlertTriangle class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>{{ aviso }}</p>
      </div>
      <label v-if="pideConfirmar" class="flex cursor-pointer items-start gap-2 text-sm">
        <input v-model="confirmado" type="checkbox" class="mt-0.5 size-4 rounded accent-campo-600" />
        <span>Confirmo que uso el tipo del día anterior. La operación quedará en la lista «por revisar».</span>
      </label>
    </template>
  </div>
</template>
