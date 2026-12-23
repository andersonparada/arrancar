<script setup lang="ts">
import { usarCarteraEncendida } from '../../composables/cartera-encendida';
import { Info, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  MAXIMO_DEL_MOTIVO,
  opcionesDeCausa,
  pideFechaDeLaSat,
  type EdicionDeAnulacion,
} from '../../composables/documentos/reglas-de-baja-de-documento';
import { AYUDA_DE_ANULAR, AYUDA_DE_NO_CORRESPONDE, DESTINOS_DEL_DINERO } from '../../textos-de-documentos';

/** `resumen` dice qué va a pasar; `puedeEliminar` (lo dice el servidor) ofrece borrar en vez de anular. */
defineProps<{
  resumen: string;
  puedeEliminar: boolean;
  conDinero: boolean;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: []; eliminar: [] }>();
const edicion = defineModel<EdicionDeAnulacion>({ required: true });
const conCartera = usarCarteraEncendida();
const causas = opcionesDeCausa();
const destinosDelDinero = [
  { valor: '', texto: 'Escoja qué pasa con lo cobrado' },
  ...Object.entries(DESTINOS_DEL_DINERO).map(([valor, texto]) => ({ valor, texto })),
];
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Anular el registro" @cerrar="emit('cerrar')">
    <form id="form-anulacion" class="space-y-4" @submit.prevent="emit('guardar')">
      <p
        class="flex gap-2 rounded-lg bg-trigo-300/40 p-3 text-sm text-tierra-800 dark:bg-trigo-500/20 dark:text-trigo-300"
      >
        <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{{ AYUDA_DE_ANULAR }}</span>
      </p>
      <p class="text-sm">{{ resumen }}</p>
      <CampoSelector v-model="edicion.causa" etiqueta="Causa" requerido :opciones="causas" :error="errores.causa" />
      <p
        v-if="edicion.causa === 'no_corresponde_a_la_empresa'"
        class="text-sm text-tierra-600 dark:text-tierra-300"
        role="status"
      >
        {{ AYUDA_DE_NO_CORRESPONDE }}
      </p>
      <CampoTexto
        v-if="pideFechaDeLaSat(edicion.causa)"
        v-model="edicion.fecha"
        tipo="date"
        etiqueta="Fecha en que la SAT anuló el documento"
        requerido
        :maximo="edicion.hasta"
        ayuda="La que dice el DTE anulado en la SAT. No cambia el mes: el IVA sale del mes de la emisión."
        :error="errores.fechaDeAnulacion"
      />
      <CampoSelector
        v-if="conDinero"
        v-model="edicion.destinoDelDinero"
        etiqueta="Lo cobrado de contado"
        requerido
        :error="errores.destinoDelDinero ?? errores.liquidacion"
        :opciones="destinosDelDinero"
        ayuda="Si lo devuelve, sale por el mismo medio por donde entró; sin turno de caja, el efectivo se devuelve de valores por depositar."
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        :longitud-maxima="MAXIMO_DEL_MOTIVO"
        ayuda="Qué pasó, en pocas palabras."
        :error="errores.motivo"
      />
      <div
        v-if="puedeEliminar"
        v-permiso="'libro-de-ventas.documentos.eliminar'"
        class="rounded-lg border border-dashed border-tierra-300 p-3 text-sm dark:border-tierra-600"
      >
        <p class="font-medium">¿Fue un error de captura? Elimínelo.</p>
        <p class="mt-1 text-tierra-600 dark:text-tierra-300">
          {{ conCartera ? 'Mientras la cartera no lo haya procesado, puede' : 'Puede' }} borrarlo por completo en vez de
          dejarlo anulado.
        </p>
        <BotonBase class="mt-2" variante="secundario" pequeno :icono="Trash2" @click="emit('eliminar')">
          Eliminar en vez de anular
        </BotonBase>
      </div>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-anulacion" variante="peligro" :cargando="enviando">
        Anular el registro
      </BotonBase>
    </template>
  </VentanaModal>
</template>
