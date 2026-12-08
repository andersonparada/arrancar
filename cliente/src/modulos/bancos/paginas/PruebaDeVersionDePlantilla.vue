<script setup lang="ts">
import { Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AvisoDeTamanoReal from '../componentes/formatos-de-cheque/AvisoDeTamanoReal.vue';
import HojaDeCheque from '../componentes/formatos-de-cheque/HojaDeCheque.vue';
import ReglaDeAlineacion from '../componentes/formatos-de-cheque/ReglaDeAlineacion.vue';
import VistaAEscala from '../componentes/formatos-de-cheque/VistaAEscala.vue';
import { usarPruebaDeAlineacion } from '../composables/formatos-de-cheque/usar-prueba-de-alineacion';

/**
 * La hoja de prueba de una versión de una base, para soporte: sin empresa, con la fecha de hoy y el lugar «Guatemala».
 * No marca nada como probado (eso lo hace cada cuenta con su formato).
 */
const props = defineProps<{ clave: string; numero: string }>();
const { prueba, cargando, imprimir } = usarPruebaDeAlineacion({
  version: { clave: props.clave, numero: Number(props.numero) },
});
const volver = {
  texto: 'Volver a la historia de la base',
  ruta: { name: 'plataforma-plantillas-de-cheque.historia', params: { clave: props.clave } },
};
</script>

<template>
  <div v-if="prueba" class="space-y-4">
    <div class="space-y-4 print:hidden">
      <EncabezadoPagina
        :titulo="`Hoja de prueba: ${prueba.nombre}, versión ${numero}`"
        descripcion="Imprímala en papel blanco y póngala sobre un cheque contra la luz para comprobar las medidas de esta versión."
        :volver="volver"
      >
        <BotonBase :icono="Printer" @click="imprimir">Imprimir prueba</BotonBase>
      </EncabezadoPagina>
      <AvisoDeTamanoReal :avisos="prueba.cheque.avisos" />
    </div>

    <VistaAEscala :ancho-mm="prueba.cheque.papel.anchoMm" :alto-mm="prueba.cheque.papel.altoMm">
      <HojaDeCheque :cheque="prueba.cheque" rotulo="Hoja de prueba de una versión de la base">
        <ReglaDeAlineacion
          :papel="prueba.cheque.papel"
          :desplazamiento="prueba.cheque.desplazamiento"
          :separacion-mm="prueba.reglaMm"
        />
      </HojaDeCheque>
    </VistaAEscala>
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500 print:hidden" role="status">Preparando la hoja de prueba…</p>
</template>
