<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { puedeSerUsted } from '../composables/autoaprobacion';
import type { AccionAutorizable } from '../servicios/tipos-de-caja';

/**
 * Otra persona con permiso autoriza una operación con su usuario y contraseña. No abre su sesión: la autorización sirve
 * una sola vez, para esta operación, y vence en pocos minutos.
 */
defineProps<{
  abierta: boolean;
  resumen: string;
  /** Lo que el servidor dice que se va a autorizar, tal cual. */
  detalle?: string | undefined;
  /** El dueño se autoriza a sí mismo escribiendo otra vez su contraseña. */
  propia?: boolean;
  /** Lo que se autoriza; según ella, quien es el único con el permiso puede escribir sus propios datos. */
  accion?: AccionAutorizable | undefined;
  mensaje: string;
  enviando: boolean;
}>();
const edicion = defineModel<{ usuario: string; contrasena: string }>({ required: true });
const emit = defineEmits<{ cerrar: []; autorizar: [] }>();
</script>

<template>
  <VentanaModal
    :abierta="abierta"
    :titulo="propia ? 'Escriba otra vez su contraseña' : 'Se necesita otra persona'"
    encima="maxima"
    @cerrar="emit('cerrar')"
  >
    <form id="form-de-autorizacion" class="space-y-4" novalidate @submit.prevent="emit('autorizar')">
      <p v-if="detalle" class="text-sm font-medium">{{ detalle }}</p>
      <p v-if="propia" class="text-sm" role="note">
        Para {{ resumen }} como dueño, escriba otra vez su contraseña. También puede autorizarlo otra persona con su
        usuario.
      </p>
      <p v-else class="text-sm" role="note">
        Para {{ resumen }}, otra persona con permiso debe autorizarlo. Pásele el aparato y que escriba su usuario y
        contraseña. Su sesión no se abre.
        <template v-if="accion && puedeSerUsted(accion)"
          >Si usted es la única persona con ese permiso, escriba los suyos.</template
        >
      </p>
      <CampoTexto
        v-model="edicion.usuario"
        :etiqueta="propia ? 'Usuario' : 'Usuario de quien autoriza'"
        requerido
        sin-correccion
        autocompletar="off"
      />
      <CampoTexto
        v-model="edicion.contrasena"
        :etiqueta="propia ? 'Su contraseña' : 'Contraseña de quien autoriza'"
        tipo="password"
        requerido
        autocompletar="new-password"
      />
      <p v-if="mensaje" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ mensaje }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-autorizacion" :cargando="enviando">Autorizar</BotonBase>
    </template>
  </VentanaModal>
</template>
