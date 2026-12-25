<script setup lang="ts">
import { ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { puedeSerUsted } from '../composables/autoaprobacion';
import type { Credenciales } from '../composables/usar-cobro';
import type { AccionConMonto } from '../servicios/autorizaciones.api';

/**
 * La autorización de una segunda persona (§4.8): quien autoriza escribe su usuario y contraseña en este mismo equipo. No
 * abre su sesión y sirve para esta operación una sola vez, durante dos minutos. La contraseña no se guarda.
 */
const props = defineProps<{
  accion: AccionConMonto | null;
  monto: string;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const emit = defineEmits<{ autorizar: [credenciales: Credenciales]; cerrar: [] }>();

const usuario = ref('');
const contrasena = ref('');

const TEXTOS: Record<AccionConMonto, { titulo: string; explicacion: string }> = {
  descuento: {
    titulo: 'Autorizar el descuento',
    explicacion: 'Este descuento pasa de lo que usted puede dar sin permiso.',
  },
  cobro_directo_sobre_tope: {
    titulo: 'Autorizar el cobro',
    explicacion: 'Este cobro en venta directa pasa del tope de la empresa.',
  },
  aceptar_devolucion: {
    titulo: 'Aceptar la devolución',
    explicacion: 'El dinero sale de su turno: acéptelo con su usuario y contraseña.',
  },
  exceder_limite: {
    titulo: 'Autorizar el crédito',
    explicacion: 'Con lo que se va a fiar, el cliente pasa su límite de crédito.',
  },
  anular_recibo: {
    titulo: 'Autorizar la anulación',
    explicacion: 'Un recibo no se anula sin que otra persona lo autorice.',
  },
  anular_venta: {
    titulo: 'Autorizar la anulación',
    explicacion: 'Una venta no se anula sin que otra persona lo autorice.',
  },
};

watch(
  () => props.accion,
  () => (contrasena.value = ''),
);

function autorizar(): void {
  emit('autorizar', { usuario: usuario.value, contrasena: contrasena.value });
  contrasena.value = '';
}
</script>

<template>
  <VentanaModal
    :abierta="accion !== null"
    :titulo="accion ? TEXTOS[accion].titulo : ''"
    encima="maxima"
    @cerrar="emit('cerrar')"
  >
    <form id="formulario-de-autorizacion" class="space-y-4" autocomplete="off" @submit.prevent="autorizar">
      <p v-if="accion" class="text-sm">
        {{ TEXTOS[accion].explicacion }}
        Monto: <strong class="tabular-nums">{{ formatearMonto(monto) }}</strong
        >.
      </p>
      <p v-if="accion" class="text-sm text-tierra-600 dark:text-tierra-300">
        Pida a un encargado con permiso que escriba aquí su usuario y contraseña.
        <template v-if="puedeSerUsted(accion)">
          Si usted es la única persona con ese permiso, escriba los suyos.
        </template>
        <template v-else>Los suyos no sirven: tiene que ser otra persona.</template>
      </p>
      <CampoTexto
        v-model="usuario"
        etiqueta="Usuario de quien autoriza"
        :error="errores.usuario"
        autocompletar="off"
        sin-correccion
        requerido
      />
      <CampoTexto
        v-model="contrasena"
        etiqueta="Contraseña"
        tipo="password"
        :error="errores.contrasena"
        autocompletar="off"
        requerido
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="formulario-de-autorizacion" :cargando="enviando">Autorizar</BotonBase>
    </template>
  </VentanaModal>
</template>
