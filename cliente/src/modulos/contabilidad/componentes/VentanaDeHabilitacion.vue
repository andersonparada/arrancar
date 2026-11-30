<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { habilitacionIncompleta, type FormularioDeHabilitacion } from '../composables/edicion-de-impresion';
import type { FoliosDelLibro } from '../servicios/impresiones.api';

/** Registra la resolución de la SAT y el rango de folios habilitados de un libro. */
defineProps<{ libro: FoliosDelLibro | null; enviando: boolean; errores: Record<string, string> }>();
const emit = defineEmits<{ guardar: []; quitar: []; cerrar: [] }>();
const formulario = defineModel<FormularioDeHabilitacion>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="libro !== null"
    :titulo="`Habilitación: ${libro?.nombreDelLibro ?? ''}`"
    @cerrar="emit('cerrar')"
  >
    <form id="form-habilitacion" novalidate class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Anote la resolución con que la SAT habilitó las hojas. Al imprimir, el servidor rechaza lo que pase del último
        folio habilitado.
      </p>
      <CampoTexto
        v-model="formulario.resolucion"
        etiqueta="Resolución de habilitación"
        requerido
        :longitud-maxima="60"
        :error="errores['habilitacion.resolucion'] ?? errores.resolucion"
      />
      <div class="grid grid-cols-2 gap-4">
        <CampoTexto
          v-model="formulario.folioDesde"
          etiqueta="Primer folio habilitado"
          tipo="number"
          requerido
          modo-de-entrada="numeric"
          :error="errores['habilitacion.folioDesde'] ?? errores.folioDesde"
        />
        <CampoTexto
          v-model="formulario.folioHasta"
          etiqueta="Último folio habilitado"
          tipo="number"
          requerido
          modo-de-entrada="numeric"
          :error="errores['habilitacion.folioHasta'] ?? errores.folioHasta"
        />
      </div>
      <CampoTexto
        v-model="formulario.ultimoFolio"
        etiqueta="Último folio ya usado"
        tipo="number"
        modo-de-entrada="numeric"
        ayuda="Cámbielo solo si el libro ya traía hojas impresas. No puede quedar por debajo de lo impreso aquí."
        :error="errores.ultimoFolio"
      />
    </form>
    <template #pie>
      <BotonBase v-if="libro?.habilitacion" variante="fantasma" class="sm:mr-auto" @click="emit('quitar')">
        Quitar habilitación
      </BotonBase>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="form-habilitacion"
        :cargando="enviando"
        :deshabilitado="habilitacionIncompleta(formulario)"
      >
        Guardar
      </BotonBase>
    </template>
  </VentanaModal>
</template>
