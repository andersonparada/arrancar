<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeCierre } from '../../composables/inventarios/edicion-de-inventario';
import type { Inventario } from '../../servicios/inventarios.api';

/** Cerrar el inventario: resume lo contado y lo que va a pasar, y pide confirmar lo que nadie contó. */
const props = defineProps<{ inventario: Inventario; enviando: boolean; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeCierre>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();

const cifras = computed(() => {
  const { conteo } = props.inventario;
  return [
    { etiqueta: 'Encontrados', valor: conteo.encontrados },
    { etiqueta: 'En otra localidad', valor: conteo.enOtraUbicacion },
    { etiqueta: 'No encontrados', valor: conteo.noEncontrados + conteo.pendientes },
    { etiqueta: 'Sobrantes', valor: conteo.sobrantes },
  ];
});
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Cerrar el inventario" @cerrar="emit('cerrar')">
    <form id="form-de-cierre" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <dl class="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
        <div v-for="cifra in cifras" :key="cifra.etiqueta">
          <dt class="text-xs text-tierra-500">{{ cifra.etiqueta }}</dt>
          <dd class="text-xl font-semibold tabular-nums">{{ cifra.valor }}</dd>
        </div>
      </dl>
      <div v-if="inventario.conteo.pendientes > 0" class="space-y-1">
        <CampoInterruptor
          v-model="edicion.confirmarPendientes"
          :etiqueta="`Los ${inventario.conteo.pendientes} activos sin contar quedan como no encontrados`"
          descripcion="Al cerrar se propondrá darlos de baja por faltante. Si no está seguro, vuelva y cuéntelos."
        />
        <p v-if="errores.confirmarPendientes" role="alert" class="text-sm text-red-700 dark:text-red-400">
          {{ errores.confirmarPendientes }}
        </p>
      </div>
      <p role="note" class="rounded-lg bg-tierra-100 px-3 py-2 text-sm dark:bg-tierra-800">
        Al cerrar ya no se puede contar más. El cierre no da de baja ni traslada nada: propone las bajas por faltante y
        los traslados de lo hallado en otra localidad, y usted los confirma después con un resumen de cada uno.
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Seguir contando</BotonBase>
      <BotonBase tipo="submit" form="form-de-cierre" :cargando="enviando">Cerrar el inventario</BotonBase>
    </template>
  </VentanaModal>
</template>
