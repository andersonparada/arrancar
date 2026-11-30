<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeReconocer } from '../../composables/cheques-anulados/edicion-de-decision';
import { AYUDA_DE_LA_NATURALEZA, AYUDA_DE_RECONOCER, NATURALEZAS } from '../../textos-de-cheques-de-apertura';
import { TIPOS_DE_DOCUMENTO } from '../../textos';

/** Reconocer la deuda: a quién y qué es; al pie dice qué cuenta por pagar se va a crear. */
defineProps<{
  proveedores: OpcionBuscable<string>[];
  resumen: string;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeReconocer>({ required: true });
const naturalezas = opcionesDeLista(NATURALEZAS, false);
const tipos = opcionesDeLista(TIPOS_DE_DOCUMENTO, false);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Reconocer la deuda" @cerrar="emit('cerrar')">
    <form id="form-reconocer-deuda" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ AYUDA_DE_RECONOCER }}</p>
      <CampoSelector
        v-model="edicion.proveedorId"
        etiqueta="Proveedor"
        :opciones="proveedores"
        requerido
        texto-vacio="Elija el proveedor"
        :error="errores.proveedorId"
      />
      <CampoSelector
        v-model="edicion.naturaleza"
        etiqueta="Qué es la deuda"
        :opciones="naturalezas.map((o) => ({ valor: o.valor, texto: o.texto }))"
        requerido
        texto-vacio="Elija una opción"
        :error="errores.naturaleza"
      />
      <p class="-mt-2 text-xs text-tierra-500">{{ AYUDA_DE_LA_NATURALEZA }}</p>
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoSelector v-model="edicion.tipo" etiqueta="Tipo del documento original" :opciones="tipos" />
        <CampoTexto
          v-model="edicion.numero"
          etiqueta="Número del documento"
          :longitud-maxima="50"
          :error="errores.numero"
        />
      </div>
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones"
        multilinea
        :longitud-maxima="300"
        :error="errores.observaciones"
      />
      <p v-if="resumen" class="rounded-lg bg-campo-50 p-3 text-sm dark:bg-campo-950" role="status">{{ resumen }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-reconocer-deuda" :cargando="enviando">Reconocer la deuda</BotonBase>
    </template>
  </VentanaModal>
</template>
