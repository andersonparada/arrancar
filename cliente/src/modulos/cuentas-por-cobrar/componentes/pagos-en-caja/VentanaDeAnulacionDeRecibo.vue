<script setup lang="ts">
import { ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { AnulacionEscrita } from '../../composables/pagos-en-caja/usar-anulacion-de-recibo';
import AceptacionDelTurno from '../compartido/AceptacionDelTurno.vue';

/** Anular un pago: qué va a pasar, el motivo y la autorización de otra persona. */
const props = defineProps<{
  abierta: boolean;
  efecto: string;
  /** Sale dinero de otro turno por un medio que no es efectivo. */
  pideReferencia: boolean;
  /** Quien debe aceptar la salida de su turno. */
  responsable: string | null;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const emit = defineEmits<{ anular: [datos: AnulacionEscrita]; cerrar: [] }>();

const motivo = ref('');
const usuario = ref('');
const contrasena = ref('');
const referencia = ref('');
const usuarioDelTurno = ref('');
const contrasenaDelTurno = ref('');

watch(
  () => props.abierta,
  () => {
    motivo.value = '';
    contrasena.value = contrasenaDelTurno.value = referencia.value = '';
  },
);

function anular(): void {
  emit('anular', {
    ...{ motivo: motivo.value, usuario: usuario.value, contrasena: contrasena.value, referencia: referencia.value },
    aceptacion: { usuario: usuarioDelTurno.value, contrasena: contrasenaDelTurno.value },
  });
  contrasena.value = contrasenaDelTurno.value = '';
}
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Anular el recibo" @cerrar="emit('cerrar')">
    <form id="formulario-de-anular-recibo" class="space-y-4" autocomplete="off" @submit.prevent="anular">
      <p class="rounded-lg bg-red-50 p-3 text-sm text-red-900 dark:bg-red-950 dark:text-red-200" role="note">
        {{ efecto }}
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
      <CampoTexto
        v-if="pideReferencia"
        v-model="referencia"
        etiqueta="Referencia de la devolución (transferencia, voucher o cheque)"
        requerido
      />
      <AceptacionDelTurno
        v-if="responsable"
        v-model:usuario="usuarioDelTurno"
        v-model:contrasena="contrasenaDelTurno"
        :responsable="responsable"
      />
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Otra persona con permiso debe autorizarla con su usuario y contraseña. Si usted es la única con ese permiso,
        escriba los suyos.
      </p>
      <CampoTexto v-model="usuario" etiqueta="Usuario de quien autoriza" autocompletar="off" sin-correccion requerido />
      <CampoTexto v-model="contrasena" etiqueta="Contraseña" tipo="password" autocompletar="off" requerido />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No anular</BotonBase>
      <BotonBase variante="peligro" tipo="submit" form="formulario-de-anular-recibo" :cargando="enviando">
        Anular el recibo
      </BotonBase>
    </template>
  </VentanaModal>
</template>
