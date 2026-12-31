<script setup lang="ts">
import { reactive } from 'vue';
import { Inbox, Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import ContenidoDelDinero from '../componentes/dinero/ContenidoDelDinero.vue';
import VentanaDeImpuesto from '../componentes/dinero/VentanaDeImpuesto.vue';
import VentanaDeMarca from '../componentes/dinero/VentanaDeMarca.vue';
import { OPCIONES_DE_PLAZO, usarDinero } from '../composables/dinero/usar-dinero';
import { usarImpuesto } from '../composables/dinero/usar-impuesto';
import { usarMarcas } from '../composables/dinero/usar-marcas';
import { AYUDA_PRESUPUESTOS } from '../ayuda';
import { VENTANAS_PRESUPUESTOS } from '../textos';

const ventana = VENTANAS_PRESUPUESTOS.dinero;
const PERMISOS = { exportar: 'presupuestos.dinero.exportar' };
const d = reactive(usarDinero());
const recargar = () => d.cargar();
const marcas = reactive(usarMarcas({ hoy: () => d.dinero?.hoy ?? '', recargar }));
const impuesto = reactive(usarImpuesto(recargar));
const imprimir = (): void => window.print();
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina
      :titulo="ventana.titulo"
      :descripcion="ventana.descripcion"
      :ayuda="AYUDA_PRESUPUESTOS.dinero"
      class="print:hidden"
    >
      <template v-if="d.dinero">
        <AccionesDeIntercambio :permisos="PERMISOS" @exportar="d.exportar" />
        <BotonBase variante="secundario" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
      </template>
    </EncabezadoPagina>
    <EncabezadoDeImpresion :titulo="ventana.titulo" :lineas="[`${d.plazo} meses`]" />
    <CampoSelector
      v-model="d.plazo"
      etiqueta="Cuánto ver"
      :opciones="OPCIONES_DE_PLAZO"
      class="max-w-xs print:hidden"
    />
    <p v-if="d.cargando && !d.dinero" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio v-else-if="d.fallo" :icono="Inbox" titulo="No se pudo cargar">
      <BotonBase variante="secundario" @click="d.cargar">Intentar otra vez</BotonBase>
    </EstadoVacio>
    <ContenidoDelDinero v-else-if="d.dinero" :pantalla="d" :marcas="marcas" @impuesto="impuesto.abrir" />
    <VentanaDeMarca
      v-model="marcas.edicion"
      :hoy="d.dinero?.hoy ?? ''"
      :con-ventas="d.dinero?.conVentas ?? false"
      :errores="marcas.errores"
      :enviando="marcas.enviando"
      @cerrar="marcas.cerrar"
      @guardar="marcas.guardar"
    />
    <VentanaDeImpuesto
      v-model="impuesto.edicion"
      :errores="impuesto.errores"
      :enviando="impuesto.enviando"
      @cerrar="impuesto.cerrar"
      @guardar="impuesto.guardar"
      @volver="impuesto.volver"
    />
  </div>
</template>
