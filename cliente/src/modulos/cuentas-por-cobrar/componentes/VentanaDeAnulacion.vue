<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DatosDeLaAnulacion } from '../composables/usar-anulacion-de-venta';
import type { ArchivoSubido } from '../composables/usar-soporte-de-merma';
import {
  AVISOS_DE_AUTORIZACION,
  llevaMercaderia,
  mercaderiaPedida,
  RESPUESTA_VACIA,
  seReclasifica,
  type RespuestaDeMercaderia,
} from '../composables/mercaderia-de-anulacion';
import {
  destinoDeLosPagos,
  devolucionEscrita,
  MAXIMO_DE_QUIEN_RECIBIO,
  razonParaNoAnularLaVenta,
} from '../composables/anulacion-de-venta';
import type { DatosParaAnularVenta, Venta } from '../servicios/ventas.api';
import {
  avisoDeNoSeCobro,
  partesDeLaDevolucion,
  pideQuienRecibio,
  preguntasDeRegreso,
  respuestasPropuestas,
  type RespuestaDeRegreso,
} from '../composables/regreso-del-dinero';
import { nombreDeLaVenta } from '../composables/venta-con-factura/detalles-de-factura';
import type { CausaDeAnulacionDeFactura } from '../servicios/tipos-de-venta-con-factura';
import RegresoDelDinero from './RegresoDelDinero.vue';
import AceptacionDelTurno from './compartido/AceptacionDelTurno.vue';
import PreguntaDeMercaderia from './PreguntaDeMercaderia.vue';
import CausaDeLaAnulacion from './venta-con-factura/CausaDeLaAnulacion.vue';

/**
 * Anular una venta: resumen de lo que va a pasar, el motivo y la autorización de otra persona con su usuario y
 * contraseña. Una venta anulada conserva su número y no se puede deshacer.
 */
const props = defineProps<{
  abierta: boolean;
  venta: Venta;
  /** Lo que el servidor dice antes de anular; nulo mientras se lee. */
  previos: DatosParaAnularVenta | null;
  enviando: boolean;
  errores: Record<string, string>;
  archivo: ArchivoSubido | null;
  subiendo: boolean;
}>();
const emit = defineEmits<{ anular: [datos: DatosDeLaAnulacion]; subir: [archivo: File]; quitar: []; cerrar: [] }>();

const motivo = ref('');
const causa = ref<CausaDeAnulacionDeFactura | null>(null);
const fechaEnLaSat = ref('');
const conFactura = computed(() => !!props.venta.factura);
const usuario = ref('');
const contrasena = ref('');
const respuesta = ref<RespuestaDeMercaderia>({ ...RESPUESTA_VACIA });
const referencia = ref('');
const propuestoQueRecibio = (): string => props.venta.nombreDelCliente.slice(0, MAXIMO_DE_QUIEN_RECIBIO);
const recibio = ref(propuestoQueRecibio());
const respuestas = ref<Record<string, RespuestaDeRegreso>>({});
const preguntas = computed(() => (props.previos?.esDirecta ? preguntasDeRegreso(props.previos) : []));
watch(preguntas, (nuevas) => (respuestas.value = respuestasPropuestas(nuevas)));
const partes = computed(() => partesDeLaDevolucion(preguntas.value, respuestas.value));
const avisoSinCobro = computed(() => avisoDeNoSeCobro(preguntas.value, partes.value, props.previos?.efectivoNoAlcanza));
const usuarioDelTurno = ref('');
const contrasenaDelTurno = ref('');
const razon = computed(() => (props.previos ? razonParaNoAnularLaVenta(props.previos) : null));
const lista = computed(() => !!props.previos && !razon.value);

const avisoDeAutorizacion = computed(() => {
  const causa = seReclasifica(props.venta, respuesta.value);
  return causa ? AVISOS_DE_AUTORIZACION[causa] : null;
});

watch(
  () => props.abierta,
  () => {
    motivo.value = fechaEnLaSat.value = '';
    causa.value = null;
    contrasena.value = contrasenaDelTurno.value = referencia.value = '';
    recibio.value = propuestoQueRecibio();
    respuesta.value = { ...RESPUESTA_VACIA };
  },
);

function anular(): void {
  const mercaderia = mercaderiaPedida(props.venta, respuesta.value, props.archivo?.archivoId ?? null);
  const porLaSat = causa.value === 'fel_anulada_en_la_sat';
  emit('anular', {
    ...{ motivo: motivo.value, usuario: usuario.value, contrasena: contrasena.value, mercaderia },
    ...(causa.value && { causa: causa.value, fechaDeAnulacionSat: porLaSat ? fechaEnLaSat.value : null }),
    devolucion: devolucionEscrita({
      sinCaja: props.previos?.esDirecta ?? false,
      referencia: referencia.value,
      recibio: recibio.value,
      partes: partes.value,
    }),
    aceptacion: { usuario: usuarioDelTurno.value, contrasena: contrasenaDelTurno.value },
  });
  contrasena.value = contrasenaDelTurno.value = '';
}
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Anular la venta" @cerrar="emit('cerrar')">
    <form id="formulario-de-anulacion" class="space-y-4" autocomplete="off" @submit.prevent="anular">
      <p class="rounded-lg bg-red-50 p-3 text-sm text-red-900 dark:bg-red-950 dark:text-red-200" role="note">
        Se anulará <strong>{{ nombreDeLaVenta(venta) }}</strong> por
        <strong class="tabular-nums">{{ formatearMonto(venta.total) }}</strong
        >. <template v-if="conFactura">Deja también de estar anotada para el IVA</template>
        <template v-else>Conserva su número</template
        ><template v-if="venta.clienteId">, se anulan su deuda y sus recibos</template> y no se puede deshacer.
      </p>
      <p v-if="venta.facturaElectronica" class="text-sm font-medium">
        Su factura no ha salido y ya no se pedirá. Para anularla debe haber vuelto toda la mercadería.
      </p>
      <p v-if="!previos" role="status" class="text-sm">Revisando la venta…</p>
      <p v-else-if="razon" role="alert" class="text-sm text-red-700 dark:text-red-400">{{ razon }}</p>
      <ul v-else-if="!previos.esDirecta && previos.pagos.length > 0" class="list-disc pl-5 text-sm">
        <li v-for="frase in destinoDeLosPagos(previos)" :key="frase">{{ frase }}</li>
      </ul>
      <CausaDeLaAnulacion
        v-if="conFactura"
        v-model:causa="causa"
        v-model:fecha="fechaEnLaSat"
        :emitida-el="formatearFecha(venta.fecha)"
      />
      <CampoTexto
        v-model="motivo"
        etiqueta="Motivo de la anulación"
        :error="errores.motivo"
        :longitud-maxima="causa === 'fel_anulada_en_la_sat' ? 255 : 300"
        contar
        multilinea
        requerido
      />
      <PreguntaDeMercaderia
        v-if="llevaMercaderia(venta)"
        v-model="respuesta"
        :venta="venta"
        :archivo="archivo"
        :subiendo="subiendo"
        :ingredientes="previos?.ingredientesAlMomento"
        :sin-certificar="!!venta.facturaElectronica"
        @subir="emit('subir', $event)"
        @quitar="emit('quitar')"
      />
      <RegresoDelDinero
        v-if="preguntas.length > 0"
        v-model="respuestas"
        :preguntas="preguntas"
        :con-bancos="previos?.conBancos ?? false"
      />
      <CampoTexto
        v-if="previos?.pideReferencia && !previos.esDirecta"
        v-model="referencia"
        etiqueta="Referencia de la devolución (transferencia, voucher o cheque)"
        requerido
      />
      <CampoTexto
        v-if="previos?.esDirecta && pideQuienRecibio(partes)"
        v-model="recibio"
        etiqueta="Quién recibió el dinero de vuelta"
        :longitud-maxima="MAXIMO_DE_QUIEN_RECIBIO"
        requerido
      />
      <AceptacionDelTurno
        v-if="previos?.responsable"
        v-model:usuario="usuarioDelTurno"
        v-model:contrasena="contrasenaDelTurno"
        :responsable="previos.responsable.nombre"
      />
      <p v-if="avisoSinCobro" role="note" class="text-sm font-medium">{{ avisoSinCobro }}</p>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Otra persona con permiso debe autorizarla con su usuario y contraseña. Si usted es la única con ese permiso,
        escriba los suyos.
      </p>
      <p v-if="avisoDeAutorizacion" role="note" class="text-sm font-medium">{{ avisoDeAutorizacion }}</p>
      <CampoTexto v-model="usuario" etiqueta="Usuario de quien autoriza" autocompletar="off" sin-correccion requerido />
      <CampoTexto v-model="contrasena" etiqueta="Contraseña" tipo="password" autocompletar="off" requerido />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No anular</BotonBase>
      <BotonBase
        variante="peligro"
        tipo="submit"
        form="formulario-de-anulacion"
        :cargando="enviando"
        :deshabilitado="!lista || subiendo"
      >
        Anular la venta
      </BotonBase>
    </template>
  </VentanaModal>
</template>
