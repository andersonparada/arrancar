<script setup lang="ts">
import { errorDeCifra } from '@/modulos/core/utilidades/cifra-escrita';
import { Plus, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearCantidad } from '@/modulos/core/utilidades/formato';
import type { InsumoEnEdicion } from '../../composables/aplicaciones/edicion-de-aplicacion';
import { opcionesDeInsumos } from '../../composables/aplicaciones/opciones-de-aplicacion';
import type { VistaDeInsumo } from '../../composables/aplicaciones/vista-de-insumo';
import type { ExistenciaParaAplicar } from '../../servicios/referencias-de-aplicacion.api';

/**
 * Los insumos que salen de la bodega: cada uno se elige de lo que hay (con su cantidad disponible) y se escribe cuánto
 * se aplica. Mientras se escribe se ve la dosis por manzana si hay área tratada; el servidor revisa la existencia.
 */
const props = defineProps<{
  existencias: ExistenciaParaAplicar[];
  vistas: Map<number, VistaDeInsumo | null>;
  errores: Record<string, string>;
  hayBodega: boolean;
  hayArea: boolean;
}>();
const emit = defineEmits<{ agregar: []; quitar: [clave: number] }>();
const renglones = defineModel<InsumoEnEdicion[]>({ required: true });

const opcionesDe = (renglon: InsumoEnEdicion) =>
  opcionesDeInsumos(
    props.existencias,
    renglones.value.filter((otro) => otro.clave !== renglon.clave).map(({ existencia }) => existencia),
  );
const dosis = (valor: number): string => formatearCantidad(valor, undefined, 4);
/** La cantidad de un insumo lleva hasta cuatro decimales. */
const errorDeCantidad = (texto: string) => errorDeCifra(texto, 4);
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="mb-2 text-sm font-medium text-tierra-700 dark:text-tierra-200">
      Insumos<span class="text-red-600" aria-hidden="true"> *</span>
    </legend>
    <p v-if="!hayBodega" class="text-sm text-tierra-500">Elija primero la bodega para ver qué insumos hay.</p>
    <p v-else-if="!existencias.length" class="text-sm text-amber-800 dark:text-amber-300" role="status">
      No hay existencias en esa bodega, o su usuario no puede verlas. Revise la bodega o dé de alta el insumo en
      Inventarios.
    </p>
    <ul v-else class="space-y-3">
      <li
        v-for="(renglon, indice) in renglones"
        :key="renglon.clave"
        class="space-y-3 rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700"
      >
        <CampoSelector
          v-model="renglon.existencia"
          :etiqueta="`Insumo ${indice + 1}`"
          :opciones="opcionesDe(renglon)"
        />
        <CampoTexto
          v-model="renglon.cantidad"
          :etiqueta="`Cantidad${vistas.get(renglon.clave)?.unidad ? ` (${vistas.get(renglon.clave)?.unidad})` : ''}`"
          modo-de-entrada="decimal"
          :revisar="errorDeCantidad"
          :error="errores[`renglones.${indice}.cantidad`]"
        />
        <div v-if="vistas.get(renglon.clave)" class="space-y-1 text-sm" aria-live="polite">
          <p v-if="vistas.get(renglon.clave)?.masDeLoQueHay" class="text-red-700 dark:text-red-400">
            Es más de lo que hay en la bodega ({{ formatearCantidad(vistas.get(renglon.clave)?.hay ?? '0') }}).
          </p>
          <p v-if="vistas.get(renglon.clave)?.dosisPorManzana != null">
            Dosis: {{ dosis(vistas.get(renglon.clave)?.dosisPorManzana ?? 0) }} por manzana
            <template v-if="vistas.get(renglon.clave)?.recomendadaPorManzana != null">
              (la ficha recomienda hasta {{ dosis(vistas.get(renglon.clave)?.recomendadaPorManzana ?? 0) }})
            </template>
          </p>
          <p
            v-if="vistas.get(renglon.clave)?.mayorQueLaRecomendada"
            class="rounded-lg bg-amber-50 p-2 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
          >
            Esta dosis pasa de la recomendada. Puede guardar igual; quedará anotado el aviso.
          </p>
        </div>
        <BotonBase variante="fantasma" pequeno :icono="Trash2" @click="emit('quitar', renglon.clave)">
          Quitar este insumo
        </BotonBase>
      </li>
    </ul>
    <p v-if="hayBodega && existencias.length && !hayArea" class="text-xs text-tierra-500">
      Escriba el área tratada para ver la dosis por manzana.
    </p>
    <BotonBase v-if="hayBodega && existencias.length" variante="secundario" :icono="Plus" @click="emit('agregar')">
      Agregar otro insumo
    </BotonBase>
  </fieldset>
</template>
