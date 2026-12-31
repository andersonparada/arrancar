<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { OPCIONES_DE_BAJA, type EdicionDeBaja } from '../../composables/por-facturar/edicion-de-cierres';
import AvisoDeTrabajando from '../compartido/AvisoDeTrabajando.vue';
import CantidadesPendientes from './CantidadesPendientes.vue';

defineProps<{ abierta: boolean; errores: Record<string, string>; enviando: boolean }>();
const edicion = defineModel<EdicionDeBaja>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const opciones = [{ valor: null, texto: 'Elija una opción' }, ...OPCIONES_DE_BAJA];
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Dar de baja: no habrá factura" @cerrar="emit('cerrar')">
    <form id="form-de-baja" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm" role="note">
        Solo para lo que no se va a facturar. Si fue un error, anule la entrada; si sí se debe, pida un recibo.
      </p>
      <CantidadesPendientes v-model="edicion.renglones" :errores="errores" />
      <CampoSelector
        v-model="edicion.claseDeBaja"
        etiqueta="Por qué no habrá factura"
        :opciones="opciones"
        requerido
        :error="errores.claseDeBaja"
      />
      <CampoTexto v-model="edicion.motivo" etiqueta="Qué pasó" requerido multilinea :error="errores.motivo" />
      <CampoTexto v-model="edicion.soporte" etiqueta="Con qué se comprueba" requerido :error="errores.soporte" />
      <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" :error="errores.fecha" />
      <AvisoDeTrabajando :activo="enviando" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-baja" variante="peligro" :cargando="enviando">Dar de baja</BotonBase>
    </template>
  </VentanaModal>
</template>
