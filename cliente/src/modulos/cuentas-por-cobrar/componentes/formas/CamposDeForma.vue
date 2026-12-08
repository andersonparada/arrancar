<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import {
  OPCIONES_DE_PLANTILLA,
  OPCIONES_DE_TITULO,
  type EdicionDeForma,
} from '../../composables/formas/edicion-de-forma';
import type { ItemMarcable } from '../../composables/formas/opciones-de-forma';
import ListaDeMarcas from '../compartido/ListaDeMarcas.vue';
import CajasDeLaForma from './CajasDeLaForma.vue';
import NumeracionesDeLaForma from './NumeracionesDeLaForma.vue';

/**
 * Los campos de la forma de venta. `cajas` y `usuarios` son `null` cuando no se pudieron leer (sin permiso o aún no
 * existen): entonces se explica y no se ofrece una lista vacía.
 */
defineProps<{
  errores: Record<string, string>;
  cajas: ItemMarcable[] | null;
  usuarios: ItemMarcable[] | null;
}>();
const edicion = defineModel<EdicionDeForma>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :error="errores.nombre" />
    <CampoSelector
      v-model="edicion.tituloDelComprobante"
      etiqueta="Título del comprobante"
      :opciones="opcionesDeLista(OPCIONES_DE_TITULO, false)"
      requerido
      :error="errores.tituloDelComprobante"
    />
    <p class="-mt-2 text-xs text-tierra-600 dark:text-tierra-300">
      Es un comprobante interno: lleva siempre la leyenda de que no es una factura y no sustituye a una.
    </p>
    <p
      v-if="!edicion.id"
      class="rounded-xl bg-trigo-100 p-3 text-sm text-tierra-900 dark:bg-tierra-800 dark:text-tierra-100"
      role="note"
    >
      Si entrega el bien, esta venta requiere factura.
    </p>
    <p class="rounded-xl bg-tierra-100 p-3 text-xs text-tierra-700 dark:bg-tierra-800 dark:text-tierra-200" role="note">
      Una forma de control no sustituye la inscripción ante la SAT ni la factura. Si el negocio es de otro dueño (otro
      NIT u otra persona), debe llevarse en otra empresa de la cuenta.
    </p>
    <CampoSelector
      v-model="edicion.plantilla"
      etiqueta="Tamaño del papel"
      :opciones="opcionesDeLista(OPCIONES_DE_PLANTILLA, false)"
      requerido
      :error="errores.plantilla"
    />
    <CampoTexto
      v-if="!edicion.id"
      v-model="edicion.prefijo"
      etiqueta="Prefijo de la numeración"
      requerido
      sin-correccion
      :longitud-maxima="20"
      ayuda="De 2 a 6 letras o dígitos, sin espacios ni guiones (por ejemplo CV). Una vez usado, ya no se cambia."
      :error="errores.prefijo"
    />
    <NumeracionesDeLaForma v-else :prefijo="edicion.prefijoActual" :numeraciones="edicion.numeraciones" />

    <CampoInterruptor
      v-model="edicion.admiteCredito"
      etiqueta="Admite crédito"
      descripcion="Se puede vender a crédito o con pago mixto con esta forma."
    />
    <CampoInterruptor
      v-model="edicion.aplicaATodasLasCajas"
      etiqueta="Se ofrece en todas las cajas"
      :descripcion="
        cajas === null ? 'No se puede cambiar mientras no se puedan leer las cajas.' : 'Apáguelo para elegir en cuáles.'
      "
      :deshabilitado="cajas === null"
    />
    <p v-if="cajas === null" class="rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">
      Todavía no se pueden leer las cajas (aún no existen o no tiene permiso para verlas). Mientras tanto, la forma
      conserva lo que ya tiene en las cajas; no se puede cambiar desde aquí.
    </p>
    <CajasDeLaForma
      v-else-if="cajas.length"
      v-model:elegidas="edicion.cajasElegidas"
      v-model:predeterminadas="edicion.cajasPredeterminadas"
      :items="cajas"
      :para-todas="edicion.aplicaATodasLasCajas"
    />
    <CampoInterruptor
      v-model="edicion.aplicaATodosLosUsuarios"
      etiqueta="La puede usar cualquier usuario"
      descripcion="Apáguelo para elegir quiénes. Sin ninguno elegido, nadie la puede usar."
    />
    <p
      v-if="!edicion.aplicaATodosLosUsuarios && usuarios === null"
      class="rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-800"
      role="status"
    >
      Su usuario no puede ver la lista de usuarios: pida el permiso para elegir quiénes usan esta forma.
    </p>
    <ListaDeMarcas
      v-else-if="!edicion.aplicaATodosLosUsuarios"
      v-model="edicion.usuarios"
      titulo="Usuarios que la pueden usar"
      :items="usuarios ?? []"
      vacio="No hay usuarios con acceso a esta empresa."
    />
    <p v-if="errores.usuarios || errores.cajas" class="text-sm text-red-700 dark:text-red-400" role="alert">
      {{ errores.usuarios ?? errores.cajas }}
    </p>
    <CampoInterruptor
      v-model="edicion.activa"
      etiqueta="Activa"
      descripcion="Una forma inactiva ya no se ofrece al vender; lo vendido con ella se conserva."
    />
  </div>
</template>
