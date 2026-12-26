<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeClienteNuevo } from '../../composables/venta-con-factura/edicion-de-cliente-nuevo';

/** Registra al comprador sin salir de la factura. Tiene su propio formulario: Enter aquí no registra la venta. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const edicion = defineModel<EdicionDeClienteNuevo | null>({ required: true });
defineEmits<{ cerrar: []; guardar: [] }>();
const TIPOS = [
  { valor: 'individual', texto: 'Individual' },
  { valor: 'juridica', texto: 'Empresa (jurídica)' },
];
</script>

<template>
  <VentanaModal :abierta="!!edicion" titulo="Cliente nuevo" @cerrar="$emit('cerrar')">
    <form v-if="edicion" id="form-cliente-nuevo" class="space-y-4" @submit.prevent="$emit('guardar')">
      <CampoSelector v-model="edicion.tipo" etiqueta="Tipo de persona" :opciones="TIPOS" />
      <template v-if="edicion.tipo === 'individual'">
        <CampoTexto v-model="edicion.nombres" etiqueta="Nombres" requerido :error="errores.nombres" />
        <CampoTexto v-model="edicion.apellidos" etiqueta="Apellidos" :error="errores.apellidos" />
      </template>
      <CampoTexto v-else v-model="edicion.razonSocial" etiqueta="Razón social" requerido :error="errores.razonSocial" />
      <CampoTexto
        v-model="edicion.nit"
        etiqueta="NIT"
        ayuda="Como sale en la factura. Si es consumidor final, déjelo vacío."
        :error="errores.nit"
      />
      <p class="text-sm text-tierra-600 dark:text-tierra-300">Lo demás se completa después en Clientes.</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="$emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-cliente-nuevo" :cargando="enviando">Registrar</BotonBase>
    </template>
  </VentanaModal>
</template>
