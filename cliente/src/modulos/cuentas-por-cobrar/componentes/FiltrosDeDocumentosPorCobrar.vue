<script setup lang="ts">
import { FilterX } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import {
  cantidadDeFiltros,
  OPCIONES_DE_CLASE,
  OPCIONES_DE_ESTADO,
  type FiltrosDeDocumentos,
} from '../composables/filtros-de-documentos';

const filtros = defineModel<FiltrosDeDocumentos>({ required: true });
defineEmits<{ quitar: [] }>();
</script>

<template>
  <TarjetaBase class="mb-4">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <CampoSelector v-model="filtros.clase" etiqueta="Qué mostrar" :opciones="OPCIONES_DE_CLASE" />
      <CampoSelector v-model="filtros.estado" etiqueta="Estado" :opciones="OPCIONES_DE_ESTADO" />
      <CampoInterruptor
        v-model="filtros.conSaldo"
        etiqueta="Solo con saldo"
        descripcion="Lo que todavía no está cobrado o aplicado."
        class="sm:self-end"
      />
      <CampoInterruptor
        v-model="filtros.soloVencidos"
        etiqueta="Solo vencidos"
        descripcion="Cargos con saldo cuyo plazo ya pasó."
        class="sm:self-end"
      />
      <CampoInterruptor
        v-model="filtros.sinContrasena"
        etiqueta="Sin contraseña del cliente"
        descripcion="Facturas a las que aún no se les anotó."
        class="sm:self-end"
      />
    </div>
    <div v-if="cantidadDeFiltros(filtros) > 0" class="mt-3 flex justify-end">
      <BotonBase variante="fantasma" pequeno :icono="FilterX" @click="$emit('quitar')">Volver a lo habitual</BotonBase>
    </div>
  </TarjetaBase>
</template>
