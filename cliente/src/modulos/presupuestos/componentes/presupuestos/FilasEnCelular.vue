<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import { detalleDeFila, totalDeFila, type Fila, type Seccion } from '../../composables/presupuestos/filas';
import { TITULOS_DE_MEDIDA } from '../../composables/presupuestos/medidas';
import type { Renglon } from '../../servicios/presupuestos.api';
import AccionesDeFila from './AccionesDeFila.vue';
import CasillaDeMes from './CasillaDeMes.vue';

/** En el celular, un rubro a la vez: se toca para ver y corregir sus meses. */
defineProps<{ secciones: Seccion[]; meses: string[]; editable: boolean; cambiable: boolean }>();
const emit = defineEmits<{
  escribir: [fila: Fila, mes: string, texto: string];
  cambiarRenglon: [renglon: Renglon];
  cambiar: [fila: Fila];
  quitar: [fila: Fila];
}>();
</script>

<template>
  <div class="space-y-4">
    <section v-for="seccion in secciones" :key="seccion.mide" class="space-y-2">
      <h3 class="text-sm font-semibold">{{ TITULOS_DE_MEDIDA[seccion.mide] }}</h3>
      <TarjetaBase v-for="fila in seccion.filas" :key="fila.clave">
        <div class="relative">
          <details class="min-w-0">
            <summary class="cursor-pointer pr-18">
              <span class="font-medium wrap-break-word">{{ fila.rubroNombre }}</span>
              <span v-if="detalleDeFila(fila)" class="block text-xs text-tierra-500">{{ detalleDeFila(fila) }}</span>
              <span class="block text-sm tabular-nums">{{ formatearMonto(totalDeFila(fila)) }} en total</span>
            </summary>
            <ul class="mt-3 space-y-2">
              <li v-for="mes in meses" :key="mes" class="grid grid-cols-[1fr_9rem] items-center gap-2">
                <span class="text-sm">{{ formatearMes(mes) }}</span>
                <CasillaDeMes
                  :fila="fila"
                  :mes="mes"
                  :editable="editable"
                  :cambiable="cambiable"
                  @escribir="emit('escribir', fila, mes, $event)"
                  @cambiar-renglon="emit('cambiarRenglon', $event)"
                />
              </li>
            </ul>
          </details>
          <AccionesDeFila
            v-if="editable"
            class="absolute -top-2 -right-2"
            :nombre="fila.rubroNombre"
            @cambiar="emit('cambiar', fila)"
            @quitar="emit('quitar', fila)"
          />
        </div>
      </TarjetaBase>
    </section>
  </div>
</template>
