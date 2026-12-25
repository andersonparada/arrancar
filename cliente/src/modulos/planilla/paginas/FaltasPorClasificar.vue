<script setup lang="ts">
import { UserCheck } from 'lucide-vue-next';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeFalta from '../componentes/faltas/TarjetaDeFalta.vue';
import { usarFaltas } from '../composables/faltas/usar-faltas';
import { VENTANAS_PLANILLA } from '../textos';

const textos = VENTANAS_PLANILLA.faltasPorClasificar;
const { datos: faltas, cargando, fallo, motivos, enviando, registrar } = usarFaltas();
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-4">
    <EncabezadoPagina :titulo="textos.titulo" :descripcion="textos.descripcion" />
    <p v-if="cargando && !faltas.length" class="text-sm text-tierra-600" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!faltas.length && !fallo"
      :icono="UserCheck"
      titulo="No hay faltas por clasificar"
      descripcion="Cuando el caporal marque «Faltó» o «Pidió permiso», aparecerá aquí."
    />
    <template v-else>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Si no fue falta (no se le llamó o le tocaba descanso), corrija el día y marque «Hoy no le tocaba». Una
        suspensión de varios días se anota en Novedades con todos sus días.
      </p>
      <ul class="space-y-2">
        <TarjetaDeFalta
          v-for="falta in faltas"
          :key="falta.asistenciaId"
          v-model="motivos[falta.asistenciaId]"
          :falta="falta"
          :enviando="enviando === falta.asistenciaId"
          @registrar="registrar(falta)"
        />
      </ul>
    </template>
  </div>
</template>
