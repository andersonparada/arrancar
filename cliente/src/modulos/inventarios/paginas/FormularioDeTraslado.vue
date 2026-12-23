<script setup lang="ts">
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AvisoDeReferencias from '../componentes/compartido/AvisoDeReferencias.vue';
import SeccionDeRenglones from '../componentes/documentos/SeccionDeRenglones.vue';
import CamposDeTraslado from '../componentes/traslados/CamposDeTraslado.vue';
import AvisoDeTrabajando from '../componentes/compartido/AvisoDeTrabajando.vue';
import { usarFormularioDeTraslado } from '../composables/traslados/usar-formulario-de-traslado';
import { VENTANAS_INVENTARIOS } from '../textos';

const router = useRouter();
const ventana = VENTANAS_INVENTARIOS.traslado;
const {
  edicion,
  catalogo,
  avisoDeReferencias,
  opcionesDeBodegas,
  opcionesDeDestinos,
  enviando,
  errores,
  renglones,
  guardar,
} = usarFormularioDeTraslado();
const volver = {
  texto: `Volver a ${VENTANAS_INVENTARIOS.traslados.titulo}`,
  ruta: { name: 'inventarios.traslados' },
};
</script>

<template>
  <form class="space-y-4" novalidate @submit.prevent="guardar">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :volver="volver" />
    <AvisoDeReferencias :texto="avisoDeReferencias" />
    <TarjetaBase>
      <CamposDeTraslado
        v-model="edicion"
        :errores="errores"
        :opciones-de-origen="opcionesDeBodegas"
        :opciones-de-destino="opcionesDeDestinos"
      />
    </TarjetaBase>
    <TarjetaBase>
      <SeccionDeRenglones
        :renglones="edicion.renglones"
        :catalogo="catalogo"
        :errores="errores"
        :con-costo="false"
        @agregar="renglones.agregar"
        @quitar="renglones.quitar"
        @elegir-articulo="renglones.alElegirArticulo"
        @leer="renglones.leerCodigo"
      />
    </TarjetaBase>
    <AvisoDeTrabajando :activo="enviando" />
    <div class="flex justify-end gap-2">
      <BotonBase variante="secundario" @click="router.push(volver.ruta)">Cancelar</BotonBase>
      <BotonBase tipo="submit" :cargando="enviando">Registrar traslado</BotonBase>
    </div>
  </form>
</template>
