<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { computed, watch } from 'vue';
import { crearErrores, sinAviso } from '@/modulos/core/composables/usar-formulario';
import { faltanEnLasCredenciales } from '../composables/credenciales-escritas';
import { puedeSerUsted } from '../composables/autoaprobacion';
import { estaBloqueada, SIN_SABER_QUIEN_AUTORIZA, usarQuienAutoriza } from '../composables/usar-quien-autoriza';
import type { AccionAutorizable } from '../servicios/tipos-de-caja';

/**
 * Otra persona con permiso autoriza una operación con su usuario y contraseña. No abre su sesión: la autorización sirve
 * una sola vez, para esta operación, y vence en pocos minutos.
 */
const props = defineProps<{
  abierta: boolean;
  resumen: string;
  /** Lo que el servidor dice que se va a autorizar, tal cual. */
  detalle?: string | undefined;
  /** El dueño se autoriza a sí mismo escribiendo otra vez su contraseña. */
  propia?: boolean;
  /** Lo que se autoriza; según ella, quien es el único con el permiso puede escribir sus propios datos. */
  accion?: AccionAutorizable | undefined;
  cajaId?: string | undefined;
  mensaje: string;
  enviando: boolean;
}>();
const edicion = defineModel<{ usuario: string; contrasena: string }>({ required: true });
const emit = defineEmits<{ cerrar: []; autorizar: [] }>();

const errores = crearErrores();
watch(
  () => props.abierta,
  () => (errores.value = sinAviso({})),
);
function autorizar(): void {
  errores.value = faltanEnLasCredenciales(edicion.value);
  if (!Object.keys(errores.value).length) emit('autorizar');
}

const admitePropia = computed(() => !props.propia && !!props.accion && puedeSerUsted(props.accion));
const quien = usarQuienAutoriza(() =>
  props.abierta && admitePropia.value && props.cajaId ? { cajaId: props.cajaId, accion: props.accion! } : null,
);
const bloqueada = computed(() => estaBloqueada(quien.value));
const titulo = computed(() => {
  if (bloqueada.value) return 'Todavía no se puede autorizar';
  if (props.propia) return 'Escriba otra vez su contraseña';
  return quien.value?.caso === 'sola' ? 'Escriba su usuario y contraseña' : 'Se necesita otra persona';
});
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="titulo" encima="maxima" @cerrar="emit('cerrar')">
    <form id="form-de-autorizacion" class="space-y-4" novalidate @submit.prevent="autorizar">
      <p v-if="detalle" class="text-sm font-medium">{{ detalle }}</p>
      <p v-if="propia" class="text-sm" role="note">
        Para {{ resumen }} como dueño, escriba otra vez su contraseña. También puede autorizarlo otra persona con su
        usuario.
      </p>
      <p v-else-if="admitePropia" class="text-sm" role="note">
        Para {{ resumen }}: {{ quien?.texto ?? SIN_SABER_QUIEN_AUTORIZA }}
        <template v-if="!bloqueada">Su sesión no se abre.</template>
      </p>
      <p v-else class="text-sm" role="note">
        Para {{ resumen }}, otra persona con permiso debe autorizarlo. Pásele el aparato y que escriba su usuario y
        contraseña. Su sesión no se abre.
      </p>
      <template v-if="!bloqueada">
        <CampoTexto
          v-model="edicion.usuario"
          :etiqueta="propia ? 'Usuario' : 'Usuario de quien autoriza'"
          requerido
          sin-correccion
          autocompletar="off"
          :error="errores.usuario"
        />
        <CampoTexto
          v-model="edicion.contrasena"
          :etiqueta="propia ? 'Su contraseña' : 'Contraseña de quien autoriza'"
          tipo="password"
          requerido
          autocompletar="new-password"
          :error="errores.contrasena"
        />
      </template>
      <p v-if="mensaje" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ mensaje }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">{{ bloqueada ? 'Cerrar' : 'Cancelar' }}</BotonBase>
      <BotonBase v-if="!bloqueada" tipo="submit" form="form-de-autorizacion" :cargando="enviando">Autorizar</BotonBase>
    </template>
  </VentanaModal>
</template>
