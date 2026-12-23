<script setup lang="ts">
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AvisoDeTrabajando from '../componentes/compartido/AvisoDeTrabajando.vue';
import AvisoDeReferencias from '../componentes/compartido/AvisoDeReferencias.vue';
import CamposDeAjuste from '../componentes/ajustes/CamposDeAjuste.vue';
import SeccionDeLineasDeAjuste from '../componentes/ajustes/SeccionDeLineasDeAjuste.vue';
import { AVISO_SIN_DATOS_FISCALES } from '../composables/ajustes/textos-de-ajuste';
import { usarFormularioDeAjuste } from '../composables/ajustes/usar-formulario-de-ajuste';
import { VENTANAS_INVENTARIOS } from '../textos';

const router = useRouter();
const ventana = VENTANAS_INVENTARIOS.ajusteNuevo;
const {
  edicion,
  catalogo,
  salidas,
  lineas,
  verCostos,
  opcionesDeBodegas,
  avisoDeReferencias,
  debito,
  enviando,
  errores,
  guardar,
} = usarFormularioDeAjuste();
const volver = {
  texto: `Volver a ${VENTANAS_INVENTARIOS.ajustes.titulo}`,
  ruta: { name: 'inventarios.ajustes' },
};
</script>

<template>
  <form class="space-y-4" novalidate @submit.prevent="guardar">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :volver="volver" />
    <AvisoDeReferencias :texto="avisoDeReferencias" />
    <TarjetaBase>
      <CamposDeAjuste v-model="edicion" :errores="errores" :opciones-de-bodegas="opcionesDeBodegas" />
    </TarjetaBase>
    <p v-if="debito.sinDatosFiscales" role="status" class="text-sm text-tierra-600 dark:text-tierra-300">
      {{ AVISO_SIN_DATOS_FISCALES }}
    </p>
    <TarjetaBase>
      <SeccionDeLineasDeAjuste
        :lineas="edicion.lineas"
        :catalogo="catalogo"
        :salidas="salidas"
        :bodega-id="edicion.bodegaId"
        :errores="errores"
        :ver-costos="verCostos"
        :con-iva="debito.generaDebitoFiscal"
        @agregar="lineas.agregar"
        @quitar="lineas.quitar"
        @elegir-articulo="lineas.alElegirArticulo"
        @cambiar-tipo="lineas.alCambiarElTipo"
        @cambiar-causa="lineas.alCambiarLaCausa"
      />
    </TarjetaBase>
    <AvisoDeTrabajando :activo="enviando" />
    <div class="flex justify-end gap-2">
      <BotonBase variante="secundario" @click="router.push(volver.ruta)">Cancelar</BotonBase>
      <BotonBase tipo="submit" :cargando="enviando">Registrar ajuste</BotonBase>
    </div>
  </form>
</template>
