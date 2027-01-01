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
  <VentanaModal :abierta="abierta" titulo="No se va a pagar" @cerrar="emit('cerrar')">
    <form id="form-de-baja" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm" role="note">
        Es para lo que le regalaron o le perdonaron. El producto se queda en la bodega. Si sí lo va a pagar, use «No me
        van a dar factura». Si se anotó mal, anule la entrada.
      </p>
      <CantidadesPendientes v-model="edicion.renglones" :errores="errores" />
      <CampoSelector
        v-model="edicion.claseDeBaja"
        etiqueta="Por qué no se va a pagar"
        :opciones="opciones"
        requerido
        :error="errores.claseDeBaja"
      />
      <CampoTexto v-model="edicion.motivo" etiqueta="Qué pasó" requerido multilinea :error="errores.motivo" />
      <CampoTexto
        v-model="edicion.soporte"
        etiqueta="¿Qué prueba tiene? (mensaje, nota, recibo)"
        requerido
        :error="errores.soporte"
      />
      <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" :error="errores.fecha" />
      <AvisoDeTrabajando :activo="enviando" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-baja" variante="peligro" :cargando="enviando">No se va a pagar</BotonBase>
    </template>
  </VentanaModal>
</template>
