<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next';
import { useId } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { SaldosDeBodega } from '../../composables/saldos-iniciales/agrupar-saldos';
import { detallesDeSaldo } from '../../composables/saldos-iniciales/textos-de-saldos';
import type { SaldoInicial } from '../../servicios/saldos-iniciales.api';

/** Los renglones de una bodega. `modo` dice qué se puede hacer: todo, solo quitar (sin ver costos) o nada. */
defineProps<{ grupo: SaldosDeBodega; conFechaDeCapa: boolean; modo: 'completo' | 'solo_eliminar' | 'lectura' }>();
const emit = defineEmits<{ editar: [saldo: SaldoInicial]; eliminar: [saldo: SaldoInicial] }>();
const titulo = useId();
</script>

<template>
  <section :aria-labelledby="titulo" class="space-y-3">
    <h2 :id="titulo" class="flex flex-wrap items-baseline justify-between gap-x-4 text-lg font-semibold">
      <span
        >{{ grupo.bodegaNombre }}
        <span class="text-sm font-normal text-tierra-500">({{ grupo.bodegaCodigo }})</span></span
      >
      <span class="text-sm font-normal text-tierra-600 dark:text-tierra-300">
        {{ grupo.saldos.length }} {{ grupo.saldos.length === 1 ? 'renglón' : 'renglones' }}
        <template v-if="grupo.valor !== null"> · {{ formatearMonto(grupo.valor) }}</template>
      </span>
    </h2>
    <ul class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="saldo in grupo.saldos" :key="saldo.id">
        <TarjetaDeRegistro
          :titulo="`${saldo.articuloNombre} (${saldo.articuloCodigo})`"
          :detalles="detallesDeSaldo(saldo, conFechaDeCapa)"
          permiso="inventarios.saldos-iniciales.editar"
          permiso-eliminar="inventarios.saldos-iniciales.eliminar"
          eliminable
          :solo-lectura="modo === 'lectura'"
          :sin-editar="modo === 'solo_eliminar'"
          @editar="emit('editar', saldo)"
          @eliminar="emit('eliminar', saldo)"
        >
          <template v-if="modo === 'solo_eliminar'" #acciones-extra>
            <span v-permiso="'inventarios.saldos-iniciales.eliminar'" class="contents">
              <BotonBase variante="fantasma" pequeno :icono="Trash2" @click="emit('eliminar', saldo)"
                >Eliminar</BotonBase
              >
            </span>
          </template>
        </TarjetaDeRegistro>
      </li>
    </ul>
  </section>
</template>
