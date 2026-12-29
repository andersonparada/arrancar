<script setup lang="ts">
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDelPresupuesto from '../componentes/presupuestos/AccionesDelPresupuesto.vue';
import CambiosDeLoAprobado from '../componentes/presupuestos/CambiosDeLoAprobado.vue';
import CapturaDeRenglon from '../componentes/presupuestos/CapturaDeRenglon.vue';
import HistorialDeCambios from '../componentes/presupuestos/HistorialDeCambios.vue';
import IndicadorDeGuardado from '../componentes/presupuestos/IndicadorDeGuardado.vue';
import PanelDeMeses from '../componentes/presupuestos/PanelDeMeses.vue';
import ResumenPorMedida from '../componentes/presupuestos/ResumenPorMedida.vue';
import VentanaDeCopia from '../componentes/presupuestos/VentanaDeCopia.vue';
import VentanaDeImportarRenglones from '../componentes/presupuestos/VentanaDeImportarRenglones.vue';
import VentanaDePrincipal from '../componentes/presupuestos/VentanaDePrincipal.vue';
import VentanaDeRubro from '../componentes/rubros/VentanaDeRubro.vue';
import { descripcionDeFicha } from '../composables/presupuestos/detalles-de-presupuesto';
import { usarPantallaDeFicha } from '../composables/presupuestos/usar-pantalla-de-ficha';
import { AYUDA_PRESUPUESTOS } from '../ayuda';
import { VENTANAS_PRESUPUESTOS } from '../textos';

const props = defineProps<{ presupuestoId: string }>();
const p = usarPantallaDeFicha(props.presupuestoId);
const { presupuesto, meses, secciones, cambios, rubros, esperando, puedeEditar, cambiable, intercambio, guardando } = p;
const volver = {
  texto: `Volver a ${VENTANAS_PRESUPUESTOS.presupuestos.titulo}`,
  ruta: { name: 'presupuestos.presupuestos' },
};
</script>

<template>
  <p v-if="esperando" class="text-sm text-tierra-500">Cargando…</p>
  <div v-else-if="presupuesto" class="space-y-4">
    <EncabezadoPagina
      :titulo="presupuesto.nombre"
      :descripcion="descripcionDeFicha(presupuesto)"
      :volver="volver"
      :ayuda="AYUDA_PRESUPUESTOS.fichaDePresupuesto"
    >
      <AccionesDelPresupuesto
        :presupuesto="presupuesto"
        :enviando="p.acciones.enviando"
        @aprobar="p.acciones.aprobar"
        @editar="p.editarDatos"
        @como-va="p.verComoVa"
        @copiar="p.copia.abrir(presupuesto)"
        @principal="p.principal.abrir"
        @eliminar="p.acciones.eliminar(presupuesto)"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
    </EncabezadoPagina>
    <CapturaDeRenglon
      v-if="puedeEditar"
      v-model="p.captura.captura"
      :rubros="rubros"
      :ve-rubros="p.veRubros"
      :meses="meses"
      :errores="p.captura.errores"
      :enviando="p.captura.enviando"
      :cambiando="p.captura.cambiando"
      @guardar="p.captura.guardar"
      @cancelar="p.captura.cancelar"
      @nuevo-rubro="p.rubro.abrir(undefined, rubros)"
    />
    <ResumenPorMedida :secciones="secciones" />
    <p v-if="!secciones.length" class="text-sm text-tierra-500">Todavía no hay nada anotado.</p>
    <PanelDeMeses
      v-else
      :key="p.celdas.revision"
      :secciones="secciones"
      :meses="meses"
      :editable="puedeEditar"
      :cambiable="cambiable"
      @escribir="p.celdas.escribir"
      @cambiar-renglon="p.cambio.abrir"
      @cambiar="p.cambiarFila"
      @quitar="p.celdas.quitar"
    />
    <HistorialDeCambios :cambios="cambios" :renglones="presupuesto.renglones" />

    <VentanaDeRubro
      v-model="p.rubro.edicion"
      :errores="p.rubro.errores"
      :enviando="p.rubro.enviando"
      @cerrar="p.rubro.edicion.abierta = false"
      @guardar="p.rubro.guardar"
    />
    <CambiosDeLoAprobado
      :cambio="p.cambio"
      :no-previsto="p.noPrevisto"
      :cambiable="cambiable"
      :renglones="presupuesto.renglones"
      :meses="meses"
      :rubros="rubros"
      :ve-rubros="p.veRubros"
    />
    <VentanaDeCopia
      v-model="p.copia.edicion"
      :errores="p.copia.errores"
      :enviando="p.copia.enviando"
      @cerrar="p.copia.edicion.abierta = false"
      @guardar="p.copia.guardar"
    />
    <VentanaDePrincipal
      v-model:motivo="p.principal.motivo"
      :abierta="p.principal.abierta"
      :es-principal="presupuesto.esPrincipal"
      :errores="p.principal.errores"
      :enviando="p.principal.enviando"
      @cerrar="p.principal.abierta = false"
      @guardar="p.principal.guardar(!presupuesto.esPrincipal)"
    />
    <IndicadorDeGuardado :activo="guardando" />
    <VentanaDeImportarRenglones
      :estado="intercambio.estado"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
