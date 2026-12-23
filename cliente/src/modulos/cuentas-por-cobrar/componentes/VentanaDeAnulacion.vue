<script setup lang="ts">
import { ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DatosDeLaAnulacion } from '../composables/usar-anulacion-de-venta';
import {
  llevaMercaderia,
  mercaderiaPedida,
  RESPUESTA_VACIA,
  type RespuestaDeMercaderia,
} from '../composables/mercaderia-de-anulacion';
import type { Venta } from '../servicios/ventas.api';
import PreguntaDeMercaderia from './PreguntaDeMercaderia.vue';

/**
 * Anular una venta: resumen de lo que va a pasar, el motivo y la autorización de otra persona con su usuario y
 * contraseña. Una venta anulada conserva su número y no se puede deshacer.
 */
const props = defineProps<{ abierta: boolean; venta: Venta; enviando: boolean; errores: Record<string, string> }>();
const emit = defineEmits<{ anular: [datos: DatosDeLaAnulacion]; cerrar: [] }>();

const motivo = ref('');
const usuario = ref('');
const contrasena = ref('');
const respuesta = ref<RespuestaDeMercaderia>({ ...RESPUESTA_VACIA });

watch(
  () => props.abierta,
  () => {
    motivo.value = '';
    contrasena.value = '';
    respuesta.value = { ...RESPUESTA_VACIA };
  },
);

function anular(): void {
  const mercaderia = mercaderiaPedida(props.venta, respuesta.value);
  emit('anular', { motivo: motivo.value, usuario: usuario.value, contrasena: contrasena.value, mercaderia });
  contrasena.value = '';
}
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Anular la venta" @cerrar="emit('cerrar')">
    <form id="formulario-de-anulacion" class="space-y-4" autocomplete="off" @submit.prevent="anular">
      <p class="rounded-lg bg-red-50 p-3 text-sm text-red-900 dark:bg-red-950 dark:text-red-200" role="note">
        Se anulará el comprobante <strong>No. {{ venta.numeroImpreso ?? venta.numero }}</strong> por
        <strong class="tabular-nums">{{ formatearMonto(venta.total) }}</strong
        >. Conserva su número, sus pagos dejan de contar en la caja<template v-if="venta.clienteId">
          y se anulan su deuda y sus recibos</template
        >
        y no se puede deshacer.
      </p>
      <CampoTexto
        v-model="motivo"
        etiqueta="Motivo de la anulación"
        :error="errores.motivo"
        :longitud-maxima="300"
        contar
        multilinea
        requerido
      />
      <PreguntaDeMercaderia v-if="llevaMercaderia(venta)" v-model="respuesta" :venta="venta" />
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Otra persona con permiso debe autorizarla con su usuario y contraseña. Si usted es la única con ese permiso,
        escriba los suyos.
      </p>
      <CampoTexto v-model="usuario" etiqueta="Usuario de quien autoriza" autocompletar="off" sin-correccion requerido />
      <CampoTexto v-model="contrasena" etiqueta="Contraseña" tipo="password" autocompletar="off" requerido />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No anular</BotonBase>
      <BotonBase variante="peligro" tipo="submit" form="formulario-de-anulacion" :cargando="enviando">
        Anular la venta
      </BotonBase>
    </template>
  </VentanaModal>
</template>
