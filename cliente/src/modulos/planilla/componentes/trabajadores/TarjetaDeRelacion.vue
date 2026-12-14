<script setup lang="ts">
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import {
  detallesDeLaRelacion,
  ordenarCondiciones,
  periodoDeLaRelacion,
  type NombresDeReferencia,
} from '../../composables/trabajadores/detalles-de-trabajador';
import type { Condicion, Relacion } from '../../servicios/trabajadores.api';
import TarjetaDeCondicion from './TarjetaDeCondicion.vue';

/** Una relación laboral con su contrato y sus condiciones, la más reciente primero. */
const props = defineProps<{
  relacion: Relacion;
  condiciones: Condicion[];
  nombres: NombresDeReferencia;
  verMontos: boolean;
  formas: Record<string, string>;
  /** Puede corregir y eliminar la última condición. */
  puedeEditar: boolean;
}>();
defineEmits<{ corregir: [condicion: Condicion]; eliminar: [condicion: Condicion, anterior: Condicion | null] }>();

const propias = (): Condicion[] =>
  ordenarCondiciones(props.condiciones.filter((c) => c.relacionId === props.relacion.id));
</script>

<template>
  <TarjetaBase>
    <div class="flex flex-wrap items-center gap-2">
      <h3 class="text-base font-semibold">{{ periodoDeLaRelacion(relacion) }}</h3>
      <InsigniaBase :tono="relacion.fechaDeFin ? 'tierra' : 'campo'">{{
        relacion.fechaDeFin ? 'Terminada' : 'Vigente'
      }}</InsigniaBase>
    </div>
    <dl class="mt-2 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="detalle in detallesDeLaRelacion(relacion)" :key="detalle.etiqueta" class="min-w-0">
        <dt class="text-xs text-tierra-500">{{ detalle.etiqueta }}</dt>
        <dd class="break-words">{{ detalle.valor }}</dd>
      </div>
    </dl>
    <h3 class="mb-2 mt-4 text-sm font-semibold">Condiciones de pago</h3>
    <ul class="space-y-2">
      <li v-for="(condicion, indice) in propias()" :key="condicion.id">
        <TarjetaDeCondicion
          :condicion="condicion"
          :nombres="nombres"
          :ver-montos="verMontos"
          :formas="formas"
          :editable="puedeEditar && indice === 0"
          @corregir="$emit('corregir', condicion)"
          @eliminar="$emit('eliminar', condicion, propias()[indice + 1] ?? null)"
        />
      </li>
    </ul>
  </TarjetaBase>
</template>
