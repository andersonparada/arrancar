<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  AVISO_DE_OTRO_MES,
  camposDelReceptor,
  correccionPedida,
  erroresDeLaCorreccion,
} from '../../composables/factura-electronica/correccion-de-factura';
import type { CorreccionDeFactura, ReceptorDeFactura } from '../../servicios/factura-electronica.api';

/** Corregir a nombre de quién sale la factura rechazada y volver a pedirla. No cambia quién debe la venta. */
const props = defineProps<{
  abierta: boolean;
  receptor: ReceptorDeFactura;
  motivo: string | null;
  sinCliente: boolean;
  /** Pasado el plazo, la factura corregida solo sale con la fecha de hoy. */
  conFechaDeHoy: boolean;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const emit = defineEmits<{ corregir: [correccion: CorreccionDeFactura]; cerrar: [] }>();

const campos = ref(camposDelReceptor(props.receptor));
const intentado = ref(false);
watch(
  () => props.abierta,
  (abierta) => {
    if (!abierta) return;
    campos.value = camposDelReceptor(props.receptor);
    intentado.value = false;
  },
);
const faltas = computed(() => (intentado.value ? erroresDeLaCorreccion(campos.value) : {}));
const OPCIONES = [
  { valor: 'cf', texto: 'Consumidor final (CF)' },
  { valor: 'cui', texto: 'CUI' },
  { valor: 'nit', texto: 'NIT' },
];

function corregir(): void {
  intentado.value = true;
  if (Object.keys(erroresDeLaCorreccion(campos.value)).length > 0) return;
  emit('corregir', correccionPedida(campos.value, props.conFechaDeHoy));
}
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Corregir la factura" @cerrar="emit('cerrar')">
    <form id="formulario-de-correccion" class="space-y-4" novalidate @submit.prevent="corregir">
      <p v-if="motivo" class="rounded-lg bg-red-50 p-3 text-sm text-red-900 dark:bg-red-950 dark:text-red-200">
        El certificador dijo: {{ motivo }}
      </p>
      <p v-if="conFechaDeHoy" class="text-sm">
        Ya pasó el plazo: la factura saldrá con la fecha de hoy y la venta conserva la suya. {{ AVISO_DE_OTRO_MES }}
      </p>
      <p v-if="sinCliente" class="text-sm">
        La venta no tiene cliente: solo puede salir a consumidor final. Para ponerle NIT o CUI, anúlela y regístrela de
        nuevo con el cliente.
      </p>
      <CampoSelector v-model="campos.clase" etiqueta="A nombre de" :opciones="OPCIONES" requerido />
      <CampoTexto
        v-if="campos.clase !== 'cf'"
        v-model="campos.identificacion"
        :etiqueta="campos.clase === 'nit' ? 'NIT' : 'CUI'"
        :error="faltas.identificacion ?? errores['receptor.identificacion']"
        requerido
      />
      <CampoTexto
        v-model="campos.nombre"
        etiqueta="Nombre en la factura"
        :error="faltas.nombre ?? errores['receptor.nombre']"
        :longitud-maxima="200"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="formulario-de-correccion" :cargando="enviando">
        {{ conFechaDeHoy ? 'Corregir y emitir con la fecha de hoy' : 'Corregir y pedir la factura' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
