<script setup lang="ts">
import { computed } from 'vue';
import { Printer, TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AvisosDeLibros from '../componentes/AvisosDeLibros.vue';
import SolicitudDeImpresion from '../componentes/SolicitudDeImpresion.vue';
import TarjetaDeFolios from '../componentes/TarjetaDeFolios.vue';
import TarjetaDeImpresion from '../componentes/TarjetaDeImpresion.vue';
import VentanaDeAnulacionDeImpresion from '../componentes/VentanaDeAnulacionDeImpresion.vue';
import VentanaDeHabilitacion from '../componentes/VentanaDeHabilitacion.vue';
import { ordenarImpresiones } from '../composables/edicion-de-impresion';
import { usarAnulacionDeImpresion } from '../composables/usar-anulacion-de-impresion';
import { usarHabilitacionDeFolios } from '../composables/usar-habilitacion-de-folios';
import { usarImpresionDeLibros } from '../composables/usar-impresion-de-libros';
import { apiImpresiones } from '../servicios/impresiones.api';
import { VENTANAS_CONTABILIDAD } from '../textos';

const p = usarImpresionDeLibros();
const anulacion = usarAnulacionDeImpresion(p.cargar, p.descargar);
const habilitacion = usarHabilitacionDeFolios(p.cargar);
const lista = computed(() => p.datos.value.lista);
const impresiones = computed(() => ordenarImpresiones(lista.value.impresiones));
const avisos = computed(() => [
  ...lista.value.avisos,
  ...lista.value.folios.flatMap((f) => (f.aviso ? [f.aviso] : [])),
]);
/** Al recargar tras imprimir, lo que ya se ve no desaparece. */
const listo = computed(() => !p.fallo.value && (!p.cargando.value || lista.value.folios.length > 0));
</script>

<template>
  <div>
    <EncabezadoPagina
      :titulo="VENTANAS_CONTABILIDAD.impresiones.titulo"
      :descripcion="VENTANAS_CONTABILIDAD.impresiones.descripcion"
    />

    <EstadoVacio
      v-if="!p.cargando.value && p.fallo.value"
      :icono="TriangleAlert"
      titulo="No se pudo traer la impresión de libros"
      descripcion="Revise su conexión e intente de nuevo."
    >
      <BotonBase @click="p.cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <template v-else-if="listo">
      <AvisosDeLibros :avisos="avisos" />
      <SolicitudDeImpresion
        v-model="p.formulario.value"
        :ejercicios="p.ejercicios.value"
        :meses="p.meses.value"
        :rango-fijo="p.rangoFijo.value"
        :problema="p.problema.value"
        :errores="p.errores.value"
        :enviando="p.enviando.value"
        :descargando="p.descargando.value"
        @copia="p.sacarCopia"
        @imprimir="p.imprimir"
      />

      <h2 class="mt-8 mb-3 text-lg font-semibold">Folios y habilitación</h2>
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <TarjetaDeFolios
          v-for="folios in lista.folios"
          :key="folios.libro"
          :folios="folios"
          @editar="habilitacion.abrir(folios)"
        />
      </div>

      <h2 class="mt-8 mb-3 text-lg font-semibold">Impresiones hechas</h2>
      <EstadoVacio
        v-if="!impresiones.length"
        :icono="Printer"
        titulo="Todavía no hay libros impresos en definitivo"
        descripcion="Saque primero una copia de prueba para revisar el libro; cuando esté bien, imprímalo en definitivo."
      />
      <div v-else class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <TarjetaDeImpresion
          v-for="impresion in impresiones"
          :key="impresion.id"
          :impresion="impresion"
          :descargando="p.descargando.value"
          @pdf="p.descargar(() => apiImpresiones.pdf(impresion.id))"
          @anexo="p.descargar(() => apiImpresiones.anexo(impresion.id))"
          @constancia="p.descargar(() => apiImpresiones.constancia(impresion.id))"
          @anular="anulacion.pedir(impresion)"
        />
      </div>
    </template>

    <VentanaDeHabilitacion
      v-model="habilitacion.formulario.value"
      :libro="habilitacion.libro.value"
      :enviando="habilitacion.enviando.value"
      :errores="habilitacion.errores.value"
      @guardar="habilitacion.guardar"
      @quitar="habilitacion.quitar"
      @cerrar="habilitacion.cerrar"
    />
    <VentanaDeAnulacionDeImpresion
      :impresion="anulacion.porAnular.value"
      :enviando="anulacion.enviando.value"
      :errores="anulacion.errores.value"
      @confirmar="anulacion.anular"
      @cerrar="anulacion.cerrar"
    />
  </div>
</template>
