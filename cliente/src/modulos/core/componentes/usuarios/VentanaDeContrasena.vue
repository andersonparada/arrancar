<script setup lang="ts">
import { CAMPOS_CORE } from '../../ayuda';
import BotonBase from '../BotonBase.vue';
import CampoTexto from '../CampoTexto.vue';
import VentanaModal from '../VentanaModal.vue';

defineProps<{
  abierta: boolean;
  nombre: string;
  pideLaActual: boolean;
  /** Soporte dice por qué restablece; a los demás se les pide cuando el servidor lo exige (un dueño). */
  pideMotivo?: boolean;
  /** Soporte con el alta terminada: es un restablecimiento y el motivo es obligatorio. */
  recuperacion?: boolean;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const contrasena = defineModel<string>('contrasena', { required: true });
const contrasenaActual = defineModel<string>('contrasenaActual', { required: true });
const motivo = defineModel<string>('motivo');
</script>

<template>
  <VentanaModal
    :abierta="abierta"
    :titulo="recuperacion ? 'Restablecer contraseña' : 'Cambiar contraseña'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-contrasena" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600">
        Nueva contraseña para <strong>{{ nombre }}</strong
        >. Se cerrarán sus sesiones abiertas.
      </p>
      <p v-if="!pideLaActual" class="text-sm text-tierra-600">
        {{ CAMPOS_CORE.entregaDeContrasenaAjena }}
      </p>
      <CampoTexto
        v-if="pideLaActual"
        v-model="contrasenaActual"
        etiqueta="Contraseña actual"
        tipo="password"
        autocompletar="current-password"
        requerido
        :error="errores.contrasenaActual"
      />
      <CampoTexto
        v-model="contrasena"
        etiqueta="Nueva contraseña"
        tipo="password"
        autocompletar="new-password"
        requerido
        :error="errores.contrasena"
      />
      <CampoTexto
        v-if="pideMotivo || errores.motivo || motivo"
        v-model="motivo"
        etiqueta="Motivo del restablecimiento"
        :ayuda="
          recuperacion
            ? 'Queda anotado y se le muestra a quienes tienen acceso total.'
            : 'Obligatorio si es el propietario de la cuenta o el dueño de una empresa.'
        "
        :requerido="recuperacion"
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-contrasena" :cargando="enviando">{{
        recuperacion ? 'Restablecer' : 'Cambiar'
      }}</BotonBase>
    </template>
  </VentanaModal>
</template>
