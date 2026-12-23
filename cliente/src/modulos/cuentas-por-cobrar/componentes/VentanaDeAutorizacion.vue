<script setup lang="ts">
import { ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Credenciales } from '../composables/usar-cobro';
import type { AccionAAutorizar } from '../servicios/autorizaciones.api';

/**
 * La autorización de una segunda persona (§4.8): quien autoriza escribe su usuario y contraseña en este mismo equipo. No
 * abre su sesión y sirve para esta operación una sola vez, durante dos minutos. La contraseña no se guarda.
 */
const props = defineProps<{
  accion: AccionAAutorizar | null;
  monto: string;
  enviando: boolean;
  errores: Record<string, string>;
  /** Sobre qué es, cuando hay varias cosas que autorizar una tras otra. */
  detalle?: string;
}>();
const emit = defineEmits<{ autorizar: [credenciales: Credenciales]; cerrar: [] }>();

const usuario = ref('');
const contrasena = ref('');
const motivo = ref('');

const TEXTOS: Record<AccionAAutorizar, { titulo: string; explicacion: string }> = {
  descuento: {
    titulo: 'Autorizar el descuento',
    explicacion: 'Este descuento pasa de lo que usted puede dar sin permiso.',
  },
  cobro_directo_sobre_tope: {
    titulo: 'Autorizar el cobro',
    explicacion: 'Este cobro en venta directa pasa del tope de la empresa.',
  },
  vender_lote_vencido: {
    titulo: 'Autorizar un lote vencido',
    explicacion:
      'Un lote vencido no se vende al público: solo sale para desecho, reproceso o uso interno, con la autorización de otra persona.',
  },
  anular_venta: {
    titulo: 'Autorizar la anulación',
    explicacion: 'Una venta no se anula sin que otra persona lo autorice.',
  },
};

watch(
  () => props.accion,
  () => {
    contrasena.value = '';
    motivo.value = '';
  },
);

function autorizar(): void {
  const credenciales = { usuario: usuario.value, contrasena: contrasena.value };
  emit('autorizar', props.accion === 'vender_lote_vencido' ? { ...credenciales, motivo: motivo.value } : credenciales);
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
        <template v-if="accion !== 'vender_lote_vencido'">
          Monto: <strong class="tabular-nums">{{ formatearMonto(monto) }}</strong
          >.
        </template>
      </p>
      <p v-if="detalle" class="text-sm font-medium">{{ detalle }}</p>
      <CampoTexto
        v-if="accion === 'vender_lote_vencido'"
        v-model="motivo"
        etiqueta="Para qué sale el lote vencido"
        :error="errores.motivo"
        autocompletar="off"
        requerido
      />
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Pida a un encargado con permiso que escriba aquí su usuario y contraseña. Si usted es la única persona con ese
        permiso, escriba los suyos.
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
