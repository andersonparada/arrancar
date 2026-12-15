<script setup lang="ts">
import { Layers, Plus, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { formatearCantidad } from '@/modulos/core/utilidades/formato';
import type { RenglonEnEdicion } from '../../composables/cosechas/edicion-de-cosecha';
import type { VistaDeMedicion } from '../../composables/cosechas/medicion-de-cosecha';

/**
 * Los productos de la cosecha: cada uno con su calidad y su medición. Por volumen (silo o troja) se escribe el volumen
 * y la densidad y se ve el peso; con la merma normal se ve también lo que entra a la bodega.
 */
defineProps<{
  productos: OpcionDeRegistro[];
  metodos: OpcionDeRegistro[];
  vistas: Map<number, VistaDeMedicion | null>;
  errores: Record<string, string>;
  hayCiclo: boolean;
  sinPermiso: boolean;
}>();
const emit = defineEmits<{ agregarProducto: []; agregarCalidad: [clave: number]; quitar: [clave: number] }>();
const renglones = defineModel<RenglonEnEdicion[]>({ required: true });

const cifra = (valor: number): string => formatearCantidad(valor, undefined, 4);
const campo = (indice: number, nombre: string): string => `renglones.${indice}.${nombre}`;
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="mb-2 text-sm font-medium text-tierra-700 dark:text-tierra-200">
      Productos cosechados<span class="text-red-600" aria-hidden="true"> *</span>
    </legend>
    <p v-if="!hayCiclo" class="text-sm text-tierra-500">Elija primero el ciclo para ver qué productos da.</p>
    <p v-else-if="sinPermiso" class="text-sm text-amber-800 dark:text-amber-300" role="status">
      Su usuario no puede ver los ciclos o los cultivos, así que no se pueden ofrecer los productos. Pida ese permiso.
    </p>
    <p v-else-if="productos.length < 2" class="text-sm text-amber-800 dark:text-amber-300" role="status">
      Este cultivo no tiene productos para este destino. Agréguelos en la ficha del cultivo, en Productos.
    </p>
    <ul v-else class="space-y-3">
      <li
        v-for="(renglon, indice) in renglones"
        :key="renglon.clave"
        class="space-y-3 rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700"
      >
        <CampoSelector
          v-model="renglon.articuloId"
          :etiqueta="`Producto ${indice + 1}`"
          :opciones="productos"
          :error="errores[campo(indice, 'articuloId')]"
        />
        <CampoTexto
          v-model="renglon.calidad"
          etiqueta="Calidad (opcional)"
          :longitud-maxima="40"
          ayuda="Por ejemplo: primera o segunda. Cada calidad lleva su renglón."
          :error="errores[campo(indice, 'calidad')]"
        />
        <CampoSelector v-model="renglon.metodoDeMedicion" etiqueta="Cómo se midió" :opciones="metodos" />
        <div v-if="renglon.metodoDeMedicion === 'volumen'" class="grid grid-cols-2 gap-3">
          <CampoTexto
            v-model="renglon.volumenM3"
            etiqueta="Volumen (m³)"
            modo-de-entrada="decimal"
            :error="errores[campo(indice, 'volumenM3')]"
          />
          <CampoTexto
            v-model="renglon.densidadTM3"
            etiqueta="Densidad (t por m³)"
            modo-de-entrada="decimal"
            ayuda="Entre 0.1 y 2."
            :error="errores[campo(indice, 'densidadTM3')]"
          />
        </div>
        <CampoTexto
          v-else
          v-model="renglon.cantidad"
          etiqueta="Cantidad"
          modo-de-entrada="decimal"
          ayuda="En la unidad con que el artículo está en Inventarios."
          :error="errores[campo(indice, 'cantidad')]"
        />
        <p v-if="vistas.get(renglon.clave)" class="text-sm" aria-live="polite">
          <template v-if="vistas.get(renglon.clave)?.unidad">
            Pesa {{ cifra(vistas.get(renglon.clave)?.medido ?? 0) }} t.
          </template>
          <template v-if="(vistas.get(renglon.clave)?.entra ?? 0) !== (vistas.get(renglon.clave)?.medido ?? 0)">
            Entra a la bodega {{ cifra(vistas.get(renglon.clave)?.entra ?? 0) }}
            {{ vistas.get(renglon.clave)?.unidad ?? '' }} (sin la merma normal).
          </template>
        </p>
        <details class="rounded-xl ring-1 ring-tierra-200 dark:ring-tierra-700">
          <summary
            class="min-h-12 cursor-pointer px-4 py-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
          >
            Más datos (merma, humedad, boleta)
          </summary>
          <div class="space-y-4 border-t border-tierra-200 p-4 dark:border-tierra-700">
            <CampoTexto
              v-model="renglon.mermaNormalPct"
              etiqueta="Merma normal (%)"
              modo-de-entrada="decimal"
              ayuda="Lo que se pierde normalmente al secar o limpiar; no entra a la bodega."
              :error="errores[campo(indice, 'mermaNormalPct')]"
            />
            <CampoTexto
              v-model="renglon.humedadPct"
              etiqueta="Humedad (%)"
              modo-de-entrada="decimal"
              :error="errores[campo(indice, 'humedadPct')]"
            />
            <CampoTexto
              v-model="renglon.boletaDeBascula"
              etiqueta="Boleta de báscula"
              :longitud-maxima="40"
              :error="errores[campo(indice, 'boletaDeBascula')]"
            />
          </div>
        </details>
        <div class="flex flex-wrap gap-2">
          <BotonBase
            variante="secundario"
            pequeno
            :icono="Layers"
            :deshabilitado="!renglon.articuloId"
            @click="emit('agregarCalidad', renglon.clave)"
          >
            Otra calidad de este producto
          </BotonBase>
          <BotonBase variante="fantasma" pequeno :icono="Trash2" @click="emit('quitar', renglon.clave)">
            Quitar
          </BotonBase>
        </div>
      </li>
    </ul>
    <BotonBase
      v-if="hayCiclo && productos.length > 1"
      variante="secundario"
      :icono="Plus"
      @click="emit('agregarProducto')"
    >
      Agregar otro producto
    </BotonBase>
  </fieldset>
</template>
