<script setup lang="ts">
import { ClipboardCheck, ShieldCheck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { detallesDeLaAfiliacion } from '../../composables/trabajadores/detalles-de-trabajador';
import type { Trabajador } from '../../servicios/trabajadores.api';

/** La afiliación al IGSS y, si faltan datos de la persona, el acceso a completarlos. */
defineProps<{ trabajador: Trabajador; puedeEditar: boolean }>();
defineEmits<{ cambiar: []; completar: [] }>();
</script>

<template>
  <TarjetaBase>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <h2 class="text-base font-semibold">Seguro social (IGSS)</h2>
        <InsigniaBase :tono="trabajador.afiliadoIgss ? 'campo' : 'rojo'">
          {{ trabajador.afiliadoIgss ? 'Afiliado' : 'Sin IGSS' }}
        </InsigniaBase>
        <InsigniaBase v-if="trabajador.datosIncompletos" tono="trigo">Datos incompletos</InsigniaBase>
      </div>
      <div v-if="puedeEditar" class="flex flex-wrap gap-2">
        <BotonBase
          v-if="trabajador.datosIncompletos"
          variante="secundario"
          :icono="ClipboardCheck"
          @click="$emit('completar')"
        >
          Completar datos
        </BotonBase>
        <BotonBase variante="secundario" :icono="ShieldCheck" @click="$emit('cambiar')">Cambiar afiliación</BotonBase>
      </div>
    </div>
    <dl class="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
      <div v-for="detalle in detallesDeLaAfiliacion(trabajador)" :key="detalle.etiqueta" class="min-w-0">
        <dt class="text-xs text-tierra-500">{{ detalle.etiqueta }}</dt>
        <dd class="break-words">{{ detalle.valor }}</dd>
      </div>
    </dl>
  </TarjetaBase>
</template>
