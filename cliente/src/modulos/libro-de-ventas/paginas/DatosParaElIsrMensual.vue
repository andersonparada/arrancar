<script setup lang="ts">
import { Calculator, Receipt } from 'lucide-vue-next';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AvisosDelLibro from '../componentes/libro/AvisosDelLibro.vue';
import CifrasDelIsr from '../componentes/isr-mensual/CifrasDelIsr.vue';
import EstadoDelPagoDelIsr from '../componentes/isr-mensual/EstadoDelPagoDelIsr.vue';
import PestanasDeFacturasDelIsr from '../componentes/isr-mensual/PestanasDeFacturasDelIsr.vue';
import TablaDeFacturasDelIsr from '../componentes/isr-mensual/TablaDeFacturasDelIsr.vue';
import VentanaDeMarcaDePagado from '../componentes/isr-mensual/VentanaDeMarcaDePagado.vue';
import VentanaDeQuitarMarca from '../componentes/isr-mensual/VentanaDeQuitarMarca.vue';
import { fechaDe } from '../composables/documentos/edicion-de-documento';
import { etiquetaDePeriodo } from '../composables/documentos/filtros-de-documentos';
import { hayIsrPorPagar } from '../composables/isr-mensual/datos-del-isr';
import { usarIsrMensual } from '../composables/isr-mensual/usar-isr-mensual';
import { usarPagoDelIsr } from '../composables/isr-mensual/usar-pago-del-isr';
import { VENTANA_DEL_ISR as textos } from '../textos-del-isr';

const { periodo, datos, cargando, vista, opcionesDePeriodo, filasVisibles, conteo, recargar } = usarIsrMensual();
const { marca, anulacion } = usarPagoDelIsr(periodo, recargar);
const hoy = fechaDe(new Date());
</script>

<template>
  <div class="min-w-0">
    <EncabezadoPagina
      :titulo="textos.titulo"
      :descripcion="textos.descripcion"
      :volver="{ texto: textos.volver, ruta: { name: 'libro-de-ventas.libro' } }"
    />

    <div class="mb-4 max-w-xs">
      <CampoSelector v-model="periodo" etiqueta="Período" :opciones="opcionesDePeriodo" />
    </div>

    <div :class="{ 'opacity-60': cargando }" :aria-busy="cargando">
      <p v-if="cargando && !datos" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <EstadoVacio
        v-else-if="datos && !datos.aplica"
        :icono="Calculator"
        :titulo="textos.noAplica"
        :descripcion="textos.noAplicaAyuda"
      />
      <template v-else-if="datos">
        <AvisosDelLibro :avisos="datos.avisos" />
        <CifrasDelIsr :isr="datos" :hoy="hoy" />
        <EstadoDelPagoDelIsr
          :isr="datos"
          :hay-que-pagar="hayIsrPorPagar(datos)"
          @marcar="marca.abrir"
          @quitar="anulacion.abrir"
        />
        <EstadoVacio
          v-if="datos.filas.length === 0"
          :icono="Receipt"
          :titulo="textos.sinFacturas"
          :descripcion="textos.sinFacturasAyuda"
        />
        <template v-else>
          <PestanasDeFacturasDelIsr v-model="vista" :conteo="conteo" />
          <TablaDeFacturasDelIsr :filas="filasVisibles" />
        </template>
      </template>
    </div>

    <VentanaDeMarcaDePagado
      v-if="datos"
      v-model:fecha="marca.campos.pagadoEn"
      v-model:formulario="marca.campos.numeroDeFormulario"
      :abierta="marca.abierta.value"
      :periodo="etiquetaDePeriodo(periodo)"
      :impuesto="datos.impuestoDelPagoDirecto"
      :facturas="datos.filas.length"
      :enviando="marca.enviando.value"
      :errores="marca.errores.value"
      :hoy="hoy"
      @guardar="marca.guardar"
      @cerrar="marca.abierta.value = false"
    />
    <VentanaDeQuitarMarca
      v-model:motivo="anulacion.motivo.value"
      :abierta="anulacion.abierta.value"
      :periodo="etiquetaDePeriodo(periodo)"
      :enviando="anulacion.enviando.value"
      :errores="anulacion.errores.value"
      @guardar="anulacion.guardar"
      @cerrar="anulacion.abierta.value = false"
    />
  </div>
</template>
