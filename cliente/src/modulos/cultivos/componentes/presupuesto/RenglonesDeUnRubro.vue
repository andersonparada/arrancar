<script setup lang="ts">
import { Pencil, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearCantidad, formatearMonto } from '@/modulos/core/utilidades/formato';
import { deCentavos, nombreDelMes, type FilaDePresupuesto } from '../../composables/presupuesto/edicion-de-presupuesto';
import type { RenglonDePresupuesto } from '../../servicios/presupuesto.api';

/** Los renglones de un rubro del presupuesto, en tarjetas que caben en el celular, con editar y quitar. */
defineProps<{ fila: FilaDePresupuesto; editable: boolean }>();
const emit = defineEmits<{ editar: [renglon: RenglonDePresupuesto]; quitar: [renglon: RenglonDePresupuesto] }>();
</script>

<template>
  <section :aria-label="`Renglones de ${fila.rubroNombre}`">
    <h3 class="mb-2 flex items-baseline justify-between gap-2 text-sm font-semibold">
      <span class="min-w-0 wrap-break-word">{{ fila.rubroNombre }}</span>
      <span class="tabular-nums">{{ formatearMonto(deCentavos(fila.total)) }}</span>
    </h3>
    <ul class="space-y-2">
      <li
        v-for="renglon in fila.renglones"
        :key="renglon.id"
        class="flex items-start justify-between gap-2 rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700"
      >
        <div class="min-w-0">
          <p class="font-medium wrap-break-word">{{ renglon.concepto }}</p>
          <p class="text-xs text-tierra-600 dark:text-tierra-300">
            {{ nombreDelMes(renglon.mes)
            }}<template v-if="renglon.tipoDeLaborNombre"> · {{ renglon.tipoDeLaborNombre }}</template
            ><template v-if="renglon.cantidad && renglon.costoUnitario">
              · {{ formatearCantidad(renglon.cantidad, renglon.unidad ?? undefined) }} ×
              {{ formatearMonto(renglon.costoUnitario) }}</template
            >
          </p>
        </div>
        <div class="flex shrink-0 items-center gap-1">
          <span class="font-medium tabular-nums">{{ formatearMonto(renglon.monto) }}</span>
          <template v-if="editable">
            <BotonBase
              v-permiso="'cultivos.ciclos.editar'"
              variante="fantasma"
              pequeno
              :icono="Pencil"
              :aria-label="`Editar ${renglon.concepto}`"
              @click="emit('editar', renglon)"
            />
            <BotonBase
              v-permiso="'cultivos.ciclos.editar'"
              variante="fantasma"
              pequeno
              :icono="Trash2"
              :aria-label="`Quitar ${renglon.concepto}`"
              @click="emit('quitar', renglon)"
            />
          </template>
        </div>
      </li>
    </ul>
  </section>
</template>
