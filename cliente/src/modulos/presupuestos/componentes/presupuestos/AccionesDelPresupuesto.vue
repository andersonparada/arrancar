<script setup lang="ts">
import { ChartColumn, Check, Copy, Pencil, Star, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import type { PresupuestoConRenglones } from '../../servicios/presupuestos.api';

defineProps<{ presupuesto: PresupuestoConRenglones; enviando: boolean }>();
const emit = defineEmits<{
  aprobar: [];
  editar: [];
  copiar: [];
  principal: [];
  eliminar: [];
  exportar: [];
  importar: [];
  comoVa: [];
}>();
const EXPORTAR = 'presupuestos.presupuestos.exportar';
const IMPORTAR = 'presupuestos.presupuestos.importar';
</script>

<template>
  <BotonBase
    v-if="presupuesto.estado === 'borrador' && presupuesto.renglones.length"
    v-permiso="'presupuestos.presupuestos.aprobar'"
    :icono="Check"
    :cargando="enviando"
    @click="emit('aprobar')"
  >
    Guardar y usar
  </BotonBase>
  <BotonBase
    v-if="presupuesto.estado === 'borrador'"
    v-permiso="'presupuestos.presupuestos.editar'"
    variante="secundario"
    :icono="Pencil"
    @click="emit('editar')"
  >
    Nombre y meses
  </BotonBase>
  <BotonBase
    v-if="presupuesto.estado !== 'borrador'"
    v-permiso="'presupuestos.presupuestos.aprobar'"
    variante="secundario"
    :icono="Star"
    @click="emit('principal')"
  >
    {{ presupuesto.esPrincipal ? 'Dejar de ser principal' : 'Usar como principal' }}
  </BotonBase>
  <BotonBase
    v-if="presupuesto.renglones.length"
    :variante="presupuesto.estado === 'borrador' ? 'secundario' : 'primario'"
    :icono="ChartColumn"
    @click="emit('comoVa')"
  >
    Cómo va
  </BotonBase>
  <BotonBase v-permiso="'presupuestos.presupuestos.crear'" variante="secundario" :icono="Copy" @click="emit('copiar')">
    Copiar
  </BotonBase>
  <AccionesDeIntercambio
    :permisos="{ exportar: EXPORTAR, importar: presupuesto.estado === 'borrador' ? IMPORTAR : undefined }"
    @exportar="emit('exportar')"
    @importar="emit('importar')"
  />
  <BotonBase
    v-if="presupuesto.estado === 'borrador'"
    v-permiso="'presupuestos.presupuestos.eliminar'"
    variante="peligro"
    :icono="Trash2"
    @click="emit('eliminar')"
  >
    Eliminar
  </BotonBase>
</template>
