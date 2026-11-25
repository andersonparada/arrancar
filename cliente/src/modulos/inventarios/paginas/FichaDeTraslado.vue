<script setup lang="ts">
import { PackageCheck, Printer } from 'lucide-vue-next';
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import VentanaDeMotivo from '../componentes/compartido/VentanaDeMotivo.vue';
import HojaDeBoleta from '../componentes/traslados/HojaDeBoleta.vue';
import VentanaDeRecepcionDeTraslado from '../componentes/traslados/VentanaDeRecepcionDeTraslado.vue';
import {
  ETIQUETAS_DE_ESTADO_DE_BOLETA,
  sePuedeAnular,
  sePuedeRecibir,
  tituloDeLaBoleta,
} from '../composables/traslados/boleta-de-traslado';
import { usarFichaDeTraslado } from '../composables/traslados/usar-ficha-de-traslado';
import { VENTANAS_INVENTARIOS } from '../textos';

const props = defineProps<{ documentoId: string }>();
const { boleta, cargando, recepcion, anulacion, imprimir } = usarFichaDeTraslado(() => props.documentoId);
const sesion = usarSesion();
const empresa = computed(() => sesion.empresa?.nombre ?? '');
const volver = {
  texto: `Volver a ${VENTANAS_INVENTARIOS.traslados.titulo}`,
  ruta: { name: 'inventarios.traslados' },
};
const recibir = () =>
  recepcion.abrir({
    documentoId: boleta.value!.documentoId,
    numero: boleta.value!.numero,
    destino: boleta.value!.destino,
  });
</script>

<template>
  <div v-if="boleta" class="space-y-4">
    <div class="print:hidden">
      <EncabezadoPagina
        :titulo="tituloDeLaBoleta(boleta)"
        descripcion="Imprímala para que viaje con la mercadería: la firman quien entrega y quien recibe."
        :volver="volver"
      >
        <InsigniaBase :tono="boleta.estado === 'anulado' ? 'rojo' : boleta.estado === 'recibido' ? 'campo' : 'trigo'">
          {{ ETIQUETAS_DE_ESTADO_DE_BOLETA[boleta.estado] }}
        </InsigniaBase>
        <span v-if="sePuedeRecibir(boleta)" v-permiso="'inventarios.traslados.recibir'" class="contents">
          <BotonBase :icono="PackageCheck" @click="recibir">Recibir</BotonBase>
        </span>
        <BotonBase variante="secundario" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
        <span v-if="sePuedeAnular(boleta)" v-permiso="'inventarios.traslados.anular'" class="contents">
          <BotonBase variante="secundario" @click="anulacion.abrir">Anular</BotonBase>
        </span>
      </EncabezadoPagina>
    </div>
    <HojaDeBoleta :boleta="boleta" :empresa="empresa" />

    <VentanaDeRecepcionDeTraslado
      v-model="recepcion.edicion.value"
      :titulo="`Recibir traslado n.º ${boleta.numero}`"
      :resumen="recepcion.resumen.value"
      :enviando="recepcion.enviando.value"
      :errores="recepcion.errores.value"
      @cerrar="recepcion.cerrar"
      @guardar="recepcion.guardar"
    />
    <VentanaDeMotivo
      v-model="anulacion.edicion.value"
      :titulo="`Anular traslado n.º ${boleta.numero}`"
      :resumen="
        boleta.estado === 'recibido'
          ? 'Se anulará el traslado completo: también su recepción, y la mercadería vuelve a la bodega de origen. Si al quitarla alguna existencia quedara negativa, el sistema no lo permite y le dirá cuál. Solo se puede en un mes abierto.'
          : 'Se anulará el traslado y la mercadería en tránsito vuelve a la bodega de origen. Solo se puede en un mes abierto.'
      "
      texto-del-boton="Anular"
      :enviando="anulacion.enviando.value"
      :errores="anulacion.errores.value"
      @cerrar="anulacion.edicion.value.abierta = false"
      @guardar="anulacion.guardar"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Preparando la boleta…</p>
  <FichaNoEncontrada v-else titulo="Traslado" :volver="volver" />
</template>
