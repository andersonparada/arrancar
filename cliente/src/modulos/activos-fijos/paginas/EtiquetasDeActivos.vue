<script setup lang="ts">
import { Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import ElegirActivosParaEtiquetas from '../componentes/etiquetas/ElegirActivosParaEtiquetas.vue';
import HojaDeEtiquetas from '../componentes/etiquetas/HojaDeEtiquetas.vue';
import { FORMATOS_DE_ETIQUETAS } from '../composables/etiquetas/armado-de-etiquetas';
import { usarEtiquetas } from '../composables/etiquetas/usar-etiquetas';
import { VENTANAS_ACTIVOS_FIJOS } from '../textos';

const ventana = VENTANAS_ACTIVOS_FIJOS.etiquetas;
const e = usarEtiquetas();
</script>

<template>
  <div class="space-y-5">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" class="print:hidden">
      <BotonBase :icono="Printer" :deshabilitado="!e.etiquetas.value.length" @click="e.imprimir">
        Imprimir {{ e.etiquetas.value.length || '' }} etiquetas
      </BotonBase>
    </EncabezadoPagina>

    <div class="grid gap-6 lg:grid-cols-2 print:hidden">
      <p v-if="e.cargando.value" class="text-sm text-tierra-500">Cargando…</p>
      <ElegirActivosParaEtiquetas
        v-else
        v-model:texto="e.texto.value"
        :activos="e.visibles.value"
        :elegidos="e.elegidos.value"
        @alternar="e.alternar"
        @elegir-visibles="e.elegirVisibles"
        @quitar-todos="e.quitarTodos"
      />
      <fieldset class="space-y-2">
        <legend class="font-semibold">2. Elija el papel</legend>
        <label
          v-for="formato in FORMATOS_DE_ETIQUETAS"
          :key="formato.clave"
          class="flex cursor-pointer items-start gap-3 rounded-xl border border-tierra-200 p-3 has-checked:border-campo-600 has-checked:bg-campo-50 dark:border-tierra-700 dark:has-checked:bg-campo-950"
        >
          <input
            v-model="e.formato.value"
            type="radio"
            name="formato"
            :value="formato.clave"
            class="mt-1 size-4 accent-campo-600"
          />
          <span class="text-sm">
            <span class="block font-medium">{{ formato.nombre }}</span>
            <span class="text-tierra-500">{{ formato.descripcion }}</span>
          </span>
        </label>
        <p class="text-xs text-tierra-500">
          Al imprimir, elija escala 100 % (sin ajustar a la página) y sin encabezados. El código QR solo lleva el enlace
          a la ficha: quien lo lea debe iniciar sesión.
        </p>
      </fieldset>
    </div>

    <section aria-label="Vista previa de las etiquetas">
      <h2 class="mb-2 font-semibold print:hidden">Vista previa</h2>
      <p v-if="!e.etiquetas.value.length" class="text-sm text-tierra-500 print:hidden">
        Elija al menos un activo para ver sus etiquetas.
      </p>
      <div
        v-else
        class="max-w-full overflow-x-auto rounded-xl bg-tierra-100 p-3 dark:bg-tierra-800 print:overflow-visible print:bg-transparent print:p-0"
      >
        <HojaDeEtiquetas :etiquetas="e.etiquetas.value" :formato="e.formatoActual.value" />
      </div>
    </section>
  </div>
</template>
