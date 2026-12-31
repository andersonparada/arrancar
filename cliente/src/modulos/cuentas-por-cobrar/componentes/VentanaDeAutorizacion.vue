<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { crearErrores, sinAviso } from '@/modulos/core/composables/usar-formulario';
import { faltanEnLasCredenciales } from '../composables/credenciales-escritas';
import { puedeSerUsted } from '../composables/autoaprobacion';
import { estaBloqueada, SIN_SABER_QUIEN_AUTORIZA, usarQuienAutoriza } from '../composables/usar-quien-autoriza';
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
  /** La caja donde se autoriza: con ella se pregunta quién puede hacerlo. */
  cajaId: string | null;
  /** Los precios rebajados que se van a autorizar. */
  rebajas?: string[];
}>();
const emit = defineEmits<{ autorizar: [credenciales: Credenciales]; cerrar: [] }>();

const usuario = ref('');
const contrasena = ref('');
const faltantes = crearErrores();

const TEXTOS: Record<AccionConMonto, { titulo: string; explicacion: string; quien?: string }> = {
  descuento: {
    titulo: 'Autorizar el descuento',
    explicacion: 'Este descuento o rebaja de precio pasa de lo que usted puede dar sin permiso.',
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
  cerrar_sin_factura: {
    titulo: 'Autorizar el cierre sin factura',
    explicacion: 'La venta queda para siempre sin factura válida.',
    quien:
      'Pida a otra persona con permiso que escriba aquí su usuario y contraseña. Solo el dueño de la empresa puede autorizarlo él mismo.',
  },
};

const quien = usarQuienAutoriza(() =>
  props.accion && props.cajaId && puedeSerUsted(props.accion) ? { cajaId: props.cajaId, accion: props.accion } : null,
);

const bloqueada = computed(() => estaBloqueada(quien.value));

watch(
  () => props.accion,
  () => {
    contrasena.value = '';
    faltantes.value = sinAviso({});
  },
);

function autorizar(): void {
  faltantes.value = faltanEnLasCredenciales({ usuario: usuario.value, contrasena: contrasena.value });
  if (Object.keys(faltantes.value).length) return;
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
    <form id="formulario-de-autorizacion" class="space-y-4" autocomplete="off" novalidate @submit.prevent="autorizar">
      <p v-if="accion" class="text-sm">
        <!-- El texto del cobro sobre el tope ya lo explica, con el tope de la empresa. -->
        <template v-if="!(quien && accion === 'cobro_directo_sobre_tope')">{{ TEXTOS[accion].explicacion }} </template>
        Monto: <strong class="tabular-nums">{{ formatearMonto(monto) }}</strong
        >.
      </p>
      <ul v-if="rebajas?.length" class="list-disc pl-5 text-sm">
        <li v-for="rebaja in rebajas" :key="rebaja">{{ rebaja }}</li>
      </ul>
      <p v-if="accion" class="text-sm text-tierra-600 dark:text-tierra-300" role="note">
        <template v-if="puedeSerUsted(accion)">{{ quien?.texto ?? SIN_SABER_QUIEN_AUTORIZA }}</template>
        <template v-else>
          {{
            TEXTOS[accion].quien ??
            'Pida a un encargado con permiso que escriba aquí su usuario y contraseña. Los suyos no sirven: tiene que ser otra persona.'
          }}
        </template>
      </p>
      <template v-if="!bloqueada">
        <CampoTexto
          v-model="usuario"
          etiqueta="Usuario de quien autoriza"
          :error="faltantes.usuario ?? errores.usuario"
          autocompletar="off"
          sin-correccion
          requerido
        />
        <CampoTexto
          v-model="contrasena"
          etiqueta="Contraseña"
          tipo="password"
          :error="faltantes.contrasena ?? errores.contrasena"
          autocompletar="off"
          requerido
        />
      </template>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">{{ bloqueada ? 'Cerrar' : 'Cancelar' }}</BotonBase>
      <BotonBase v-if="!bloqueada" tipo="submit" form="formulario-de-autorizacion" :cargando="enviando"
        >Autorizar</BotonBase
      >
    </template>
  </VentanaModal>
</template>
