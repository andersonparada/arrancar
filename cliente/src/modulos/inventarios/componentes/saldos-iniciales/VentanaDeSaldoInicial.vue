<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { EdicionDeSaldo, ReglasDelLote } from '../../composables/saldos-iniciales/edicion-de-saldo';
import AvisoDeReferencias from '../compartido/AvisoDeReferencias.vue';
import AvisoDeTrabajando from '../compartido/AvisoDeTrabajando.vue';

/** Agregar o corregir un renglón del saldo inicial: lo que había de un artículo, en una bodega y lote, y lo que costó. */
defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  opcionesDeArticulos: OpcionDeRegistro[];
  opcionesDeBodegas: OpcionDeRegistro[];
  opcionesDeUnidades: OpcionDeRegistro[];
  reglas: ReglasDelLote;
  lotesExistentes: string;
  ayudaDelTipo: string | null;
  avisoDeReferencias: string | null;
  /** El día del saldo: la capa no puede ser posterior. */
  fechaDelSaldo: string | null;
  conFechaDeCapa: boolean;
}>();
const edicion = defineModel<EdicionDeSaldo>({ required: true });
const emit = defineEmits<{
  elegirArticulo: [articuloId: string | null | undefined];
  guardar: [agregarOtro: boolean];
  cerrar: [];
}>();
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Corregir saldo inicial' : 'Agregar al saldo inicial'"
    ancha
    @cerrar="emit('cerrar')"
  >
    <form id="form-de-saldo" class="space-y-4" novalidate @submit.prevent="emit('guardar', false)">
      <AvisoDeReferencias :texto="avisoDeReferencias" />
      <p v-if="fechaDelSaldo" class="text-sm text-tierra-600 dark:text-tierra-300">
        Escriba lo que había al {{ formatearFecha(fechaDelSaldo) }}, un renglón por artículo, bodega y lote.
      </p>
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoSelector
          :model-value="edicion.articuloId"
          etiqueta="Artículo"
          :opciones="opcionesDeArticulos"
          requerido
          :error="errores.articuloId"
          @update:model-value="emit('elegirArticulo', $event)"
        />
        <CampoSelector
          v-model="edicion.bodegaId"
          etiqueta="Bodega"
          :opciones="opcionesDeBodegas"
          requerido
          :error="errores.bodegaId"
        />
      </div>
      <p v-if="ayudaDelTipo" class="rounded-lg bg-trigo-300/30 px-3 py-2 text-sm dark:bg-trigo-500/20">
        {{ ayudaDelTipo }}
      </p>
      <div v-if="reglas.manejaLotes" class="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.loteCodigo"
          etiqueta="Lote"
          requerido
          sin-correccion
          :longitud-maxima="40"
          :ayuda="
            lotesExistentes
              ? `Lotes que ya existen: ${lotesExistentes}. Si el código es nuevo, se crea.`
              : 'Si el código es nuevo, se crea el lote.'
          "
          :error="errores.loteCodigo"
        />
        <CampoTexto
          v-if="reglas.manejaVencimiento"
          v-model="edicion.loteVencimiento"
          etiqueta="Vencimiento del lote"
          tipo="date"
          requerido
          :error="errores.loteVencimiento"
        />
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.cantidad"
          etiqueta="Cantidad"
          tipo="number"
          paso="any"
          requerido
          :error="errores.cantidad"
        />
        <CampoSelector
          v-if="opcionesDeUnidades.length > 1"
          v-model="edicion.unidadId"
          etiqueta="Unidad"
          :opciones="opcionesDeUnidades"
          :error="errores.unidadId"
        />
        <CampoTexto
          v-model="edicion.costoTotal"
          etiqueta="Costo total (Q)"
          tipo="number"
          paso="any"
          requerido
          ayuda="Lo que costó todo lo que había, no cada unidad."
          :error="errores.costoTotal"
        />
        <CampoTexto
          v-if="conFechaDeCapa"
          v-model="edicion.fechaDeCapa"
          etiqueta="Fecha de la compra"
          tipo="date"
          :maximo="fechaDelSaldo ?? undefined"
          ayuda="Con PEPS, sale primero lo más antiguo. Si la deja vacía se toma el día del saldo."
          :error="errores.fechaDeCapa"
        />
      </div>
      <AvisoDeTrabajando :activo="enviando" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase v-if="!edicion.id" variante="secundario" :cargando="enviando" @click="emit('guardar', true)">
        Guardar y agregar otro
      </BotonBase>
      <BotonBase tipo="submit" form="form-de-saldo" :cargando="enviando">
        {{ edicion.id ? 'Guardar corrección' : 'Guardar' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
