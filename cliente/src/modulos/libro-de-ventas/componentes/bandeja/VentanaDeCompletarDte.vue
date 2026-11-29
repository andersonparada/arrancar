<script setup lang="ts">
import { Info } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { EdicionDeCompletar } from '../../composables/bandeja/datos-de-completar';
import type { ClaseFiscal, TipoDeLinea } from '../../servicios/documentos.api';
import type { DestinoDelBorrador } from '../../servicios/dte-emitidos.api';

/**
 * Completar varias filas a la vez: lo que se escoge aquí se pone en todas las marcadas y lo que se deja en «Dejar como
 * está» no se toca. El cliente y la factura que corrige una nota son de cada documento: solo se escogen con una fila.
 */
defineProps<{
  cantidad: number;
  /** Se marcó una sola fila: el cliente se puede escoger. */
  unaSola: boolean;
  clientes: OpcionBuscable<string | null>[];
  conceptos: OpcionBuscable<string | null>[];
  tiposDeLinea: OpcionBuscable<TipoDeLinea | null>[];
  clases: OpcionBuscable<ClaseFiscal | null>[];
  destinos: OpcionBuscable<DestinoDelBorrador | null>[];
  facturas: OpcionBuscable<string | null>[];
  notaSinFacturas: boolean;
  conCartera: boolean;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const edicion = defineModel<EdicionDeCompletar>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="`Completar ${cantidad === 1 ? 'el DTE' : `${cantidad} DTE`}`"
    @cerrar="emit('cerrar')"
  >
    <form id="form-completar-dte" class="space-y-4" @submit.prevent="emit('guardar')">
      <p
        class="flex gap-2 rounded-lg bg-trigo-300/40 p-3 text-sm text-tierra-800 dark:bg-trigo-500/20 dark:text-trigo-300"
      >
        <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>Se cambia solo lo que escoja aquí. Lo demás queda como está o con lo que el sistema propone.</span>
      </p>
      <CampoSelector v-if="unaSola" v-model="edicion.clienteId" etiqueta="Cliente" :opciones="clientes" />
      <CampoSelector v-model="edicion.conceptoDeIngresoId" etiqueta="Concepto de ingreso" :opciones="conceptos" />
      <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
        <input
          v-model="edicion.usarElConceptoPropuesto"
          type="checkbox"
          class="size-5 rounded border-tierra-300 text-campo-600"
          :disabled="edicion.conceptoDeIngresoId !== null"
        />
        Usar el concepto propuesto de cada DTE (el de la última venta al cliente)
      </label>
      <CampoSelector v-model="edicion.tipoDeLinea" etiqueta="Es un bien o un servicio" :opciones="tiposDeLinea" />
      <CampoSelector v-model="edicion.claseFiscal" etiqueta="Clase fiscal" :opciones="clases" />
      <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
        <input
          v-model="edicion.usarLaClasePropuesta"
          type="checkbox"
          class="size-5 rounded border-tierra-300 text-campo-600"
          :disabled="edicion.claseFiscal !== null"
        />
        Usar la clase propuesta de cada DTE (gravada si trae IVA, exenta si no)
      </label>
      <CampoSelector v-if="conCartera" v-model="edicion.destino" etiqueta="Cartera" :opciones="destinos" />
      <CampoSelector
        v-if="facturas.length > 1"
        v-model="edicion.documentoAfectadoId"
        etiqueta="Factura que corrige esta nota"
        :opciones="facturas"
      />
      <p v-else-if="notaSinFacturas" class="text-sm text-amber-700 dark:text-amber-400" role="status">
        No hay facturas vigentes de este cliente para corregir. Si la factura aún no está registrada, regístrela primero
        y vuelva a completar la nota.
      </p>
      <p v-if="errores.general" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errores.general }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-completar-dte" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
