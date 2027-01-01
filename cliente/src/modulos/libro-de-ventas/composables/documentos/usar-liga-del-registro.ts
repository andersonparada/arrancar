import { computed, ref, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { usarPreguntaDeVenta } from '@/modulos/core/composables/usar-pregunta-de-venta';
import type {
  FacturaQuePregunta,
  RespuestaSobreLasVentas,
  VentasPorLigar,
} from '@/modulos/core/utilidades/ventas-anotadas';
import { apiLigas } from '../../servicios/ligas.api';
import { admiteOtroMes, type EdicionDeDocumento } from './edicion-de-documento';
import { sumaDeLineas } from './lineas-del-documento';

const facturaDe = ({ lineas, fechaEmision }: EdicionDeDocumento): FacturaQuePregunta => ({
  totalCentavos: aCentavos(sumaDeLineas(lineas) ?? '') ?? 0,
  fecha: fechaEmision,
});

/** Las ventas sin factura del cliente escogido: el aviso del formulario. */
function usarVentasDelCliente(edicion: EdicionDeDocumento) {
  const delCliente = ref<VentasPorLigar | null>(null);
  const sesion = usarSesion();
  /** Solo vale la respuesta de la última búsqueda. */
  let ultima = 0;
  const consultable = () =>
    !!edicion.clienteId &&
    !!edicion.fechaEmision &&
    admiteOtroMes(edicion.tipo) &&
    sesion.moduloActivo('cuentas-por-cobrar') &&
    sesion.puede('libro-de-ventas.documentos.crear');
  watch(
    () => [edicion.clienteId, edicion.fechaEmision, edicion.tipo] as const,
    async ([clienteId, fecha]) => {
      const propia = ++ultima;
      delCliente.value = null;
      if (!consultable()) return;
      const halladas = await apiLigas.porLigar(clienteId, fecha).catch(() => null);
      if (propia === ultima) delCliente.value = halladas;
    },
    { immediate: true },
  );
  // El aviso es solo del cliente: las ventas sin cliente se preguntan al registrar.
  return computed(() => delCliente.value?.delCliente ?? 0);
}

/** La pregunta de la venta ya anotada en el formulario del Libro de ventas. */
export function usarLigaDelRegistro(
  edicion: EdicionDeDocumento,
  responder: (respuesta: RespuestaSobreLasVentas, desdeElAviso: boolean) => Promise<unknown>,
) {
  const pregunta = usarPreguntaDeVenta({
    buscar: (dia) => apiLigas.porLigar(edicion.clienteId, edicion.fechaEmision, { dia }),
    responder,
  });
  const cuantas = usarVentasDelCliente(edicion);
  return {
    pregunta,
    ventasDelCliente: cuantas,
    preguntar: (halladas: VentasPorLigar) => pregunta.preguntar(halladas, facturaDe(edicion)),
    elegir: () => pregunta.elegir(facturaDe(edicion)),
  };
}
