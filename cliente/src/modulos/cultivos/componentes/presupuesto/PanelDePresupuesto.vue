<script setup lang="ts">
import { computed } from 'vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import type { usarPresupuesto } from '../../composables/presupuesto/usar-presupuesto';
import type { Ciclo } from '../../servicios/ciclos.api';
import PresupuestoDelCiclo from './PresupuestoDelCiclo.vue';
import VentanaDeCopiaDePresupuesto from './VentanaDeCopiaDePresupuesto.vue';
import VentanaDeRenglon from './VentanaDeRenglon.vue';

/** La pestaña Presupuesto del ciclo: la tabla, las ventanas de renglón y de copia, y el Excel. */
const props = defineProps<{ presupuesto: ReturnType<typeof usarPresupuesto>; ciclo: Ciclo }>();
const { ventana, copia, intercambio } = props.presupuesto;
const abierto = computed(() => props.ciclo.estado === 'planificado' || props.ciclo.estado === 'en_curso');
const mesInicial = props.ciclo.fechaDeSiembraPlaneada.slice(0, 7);
</script>

<template>
  <PresupuestoDelCiclo
    :tabla="presupuesto.tabla.value"
    :cargando="presupuesto.cargando.value"
    :editable="abierto"
    @agregar="ventana.abrir(undefined, mesInicial)"
    @copiar="copia.abrir"
    @editar="ventana.abrir"
    @quitar="presupuesto.quitar"
    @exportar="intercambio.exportar"
    @importar="intercambio.abrir"
  />
  <VentanaDeRenglon
    v-model="ventana.edicion.value"
    :errores="ventana.errores.value"
    :enviando="ventana.enviando.value"
    :rubros="presupuesto.rubros.value"
    :tipos-de-labor="presupuesto.tiposDeLabor.value"
    @cerrar="ventana.edicion.value.abierta = false"
    @guardar="ventana.guardar"
  />
  <VentanaDeCopiaDePresupuesto
    v-model="copia.copia.value"
    :errores="copia.errores.value"
    :enviando="copia.enviando.value"
    :ciclos="copia.opciones.value"
    :ciclo="ciclo.nombre"
    @cerrar="copia.copia.value.abierta = false"
    @copiar="copia.copiar"
  />
  <VentanaDeImportacion
    :estado="intercambio.estado"
    titulo="Importar presupuesto"
    @elegir="intercambio.elegir"
    @plantilla="intercambio.bajarPlantilla"
    @importar="intercambio.importar"
    @cerrar="intercambio.cerrar"
  />
</template>
