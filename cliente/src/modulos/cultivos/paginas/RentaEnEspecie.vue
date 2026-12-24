<script setup lang="ts">
import { ListChecks } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetasDeContratosEnEspecie from '../componentes/renta/TarjetasDeContratosEnEspecie.vue';
import VentanaDeCuentaDeRenta from '../componentes/renta/VentanaDeCuentaDeRenta.vue';
import VentanaDeRentaEnEspecie from '../componentes/renta/VentanaDeRentaEnEspecie.vue';
import { usarRentaEnEspecie } from '../composables/renta/usar-renta-en-especie';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.rentaEnEspecie;
const router = useRouter();
const { tarjetas, cargando, fallo, devengo, recargar } = usarRentaEnEspecie();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase
        v-permiso="'cultivos.asignaciones.ver'"
        variante="secundario"
        :icono="ListChecks"
        @click="router.push({ name: 'cultivos.asignaciones' })"
      >
        {{ VENTANAS_CULTIVOS.asignaciones.titulo }}
      </BotonBase>
    </EncabezadoPagina>
    <TarjetasDeContratosEnEspecie
      :tarjetas="tarjetas"
      :cargando="cargando"
      :fallo="fallo"
      @devengar="devengo.abrir"
      @reintentar="recargar"
    />
    <VentanaDeCuentaDeRenta :avisos="devengo.cuenta.value" @cerrar="devengo.cerrarCuenta" />
    <VentanaDeRentaEnEspecie
      v-model="devengo.edicion.value"
      :errores="devengo.errores.value"
      :enviando="devengo.enviando.value"
      :falta="devengo.falta.value"
      :resumen="devengo.resumen.value"
      :meses="devengo.opcionesDeMes.value"
      :ciclos="devengo.opcionesDeCiclo.value"
      :rubros="devengo.opcionesDeRubro.value"
      :articulos="devengo.opcionesDeArticulo.value"
      :aviso-de-lotes="devengo.avisoDeLotes.value"
      :estado-de-lotes="devengo.estadoDeLotes.value"
      :unidad="devengo.unidad.value"
      @reintentar="devengo.reintentarLotes"
      @cerrar="devengo.cerrar"
      @devengar="devengo.guardar"
    />
  </div>
</template>
