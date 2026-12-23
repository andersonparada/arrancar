<script setup lang="ts">
import { Eye, Users } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import {
  NOMBRES_DE_SITUACION,
  detallesDeLaTarjetaDeJornada,
  nombreDeLaCuadrilla,
} from '../../composables/jornadas/situaciones';
import type { Jornada } from '../../servicios/jornadas.api';

/** Una jornada de la lista; la que falta repartir ofrece repartirla de una vez. */
const props = defineProps<{ jornada: Jornada }>();
const router = useRouter();
const ir = (name: string) => router.push({ name, params: { jornadaId: props.jornada.id } });
</script>

<template>
  <TarjetaDeRegistro
    :titulo="nombreDeLaCuadrilla(jornada)"
    :detalles="detallesDeLaTarjetaDeJornada(jornada)"
    permiso="planilla.jornadas-de-cuadrilla.ver"
    :insignia="NOMBRES_DE_SITUACION[jornada.situacion]"
    sin-editar
  >
    <template #acciones-extra>
      <BotonBase variante="fantasma" pequeno :icono="Eye" @click="ir('planilla.jornadas.ficha')">Ver</BotonBase>
      <span
        v-if="jornada.situacion === 'sin_repartir'"
        v-permiso="'planilla.jornadas-de-cuadrilla.repartir'"
        class="contents"
      >
        <BotonBase pequeno :icono="Users" @click="ir('planilla.jornadas.repartir')">Repartir</BotonBase>
      </span>
    </template>
  </TarjetaDeRegistro>
</template>
