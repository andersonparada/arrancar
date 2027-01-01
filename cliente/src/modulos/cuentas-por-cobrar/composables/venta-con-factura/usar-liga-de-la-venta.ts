import { computed, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarPreguntaDeVenta } from '@/modulos/core/composables/usar-pregunta-de-venta';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { RespuestaSobreLasVentas, VentasPorLigar } from '@/modulos/core/utilidades/ventas-anotadas';
import { apiLigas } from '../../servicios/ligas.api';
import type { VentaLigadaSinAcceso } from '../../servicios/tipos-de-venta-con-factura';
import { apiVentas, type Venta } from '../../servicios/ventas.api';
import type { FacturaEnEdicion } from './edicion-de-factura';
import { facturaDeVentasAnotadas, faltaParaElegirVentas, type DondeSeRegistra } from './factura-ligada';

/** Lo que el envío de siempre comparte con la ventana de la venta ya anotada. */
export function crearEnlaceDeLiga() {
  return {
    /** Se manda con la factura cuando se contestó «es otra venta». */
    otra: ref<RespuestaSobreLasVentas>({}),
    preguntar: (_: VentasPorLigar) => {},
  };
}

export type EnlaceDeLiga = ReturnType<typeof crearEnlaceDeLiga>;

interface Partes {
  factura: () => FacturaEnEdicion;
  clienteId: () => string | null;
  donde: () => Omit<DondeSeRegistra, 'claveDeIdempotencia' | 'clienteId'>;
  enlace: EnlaceDeLiga;
  /** Vuelve a enviar lo de la pantalla como una venta nueva. */
  repetir: () => Promise<unknown>;
  alLigar: (registrada: Venta | VentaLigadaSinAcceso) => unknown;
}

const facturaQuePregunta = (factura: FacturaEnEdicion) => ({
  totalCentavos: aCentavos(sinMiles(factura.total).trim()) ?? 0,
  fecha: factura.fechaDeEmision,
});

async function ligar(partes: Partes, respuesta: RespuestaSobreLasVentas): Promise<void> {
  const clienteId = partes.clienteId() ?? '';
  const donde = { ...partes.donde(), clienteId, claveDeIdempotencia: crypto.randomUUID() };
  const pedida = facturaDeVentasAnotadas(partes.factura(), donde, respuesta);
  const registrada = await apiVentas.registrarConFactura(pedida);
  const numero = ('numeroImpreso' in registrada && registrada.numeroImpreso) || registrada.numero;
  usarAvisos().exito(`Factura ligada a la venta n.º ${numero}.`);
  await partes.alLigar(registrada);
}

/** Las ventas sin factura del cliente elegido, para avisarlo antes de que escriba los renglones. */
function usarVentasDelCliente(partes: Partes) {
  const cuantas = ref(0);
  watch(
    () => [partes.clienteId(), partes.factura().fechaDeEmision] as const,
    async ([clienteId, fecha]) => {
      cuantas.value = 0;
      if (!clienteId || !fecha) return;
      const halladas = await apiLigas.porLigar(clienteId, fecha).catch(() => null);
      if (!halladas || clienteId !== partes.clienteId()) return;
      cuantas.value = halladas.ventas.length + halladas.enOtraCaja;
    },
  );
  return cuantas;
}

/** La pregunta de la venta ya anotada en «Venta con factura»: con «sí» no se crea venta ni se cobra. */
export function usarLigaDeLaVenta(partes: Partes) {
  const pregunta = usarPreguntaDeVenta({
    buscar: () => apiLigas.porLigar(partes.clienteId()!, partes.factura().fechaDeEmision),
    responder: async (respuesta) => {
      if (!respuesta.esOtraVenta) return ligar(partes, respuesta);
      partes.enlace.otra.value = respuesta;
      void partes.repetir();
    },
  });
  partes.enlace.preguntar = (halladas) => pregunta.preguntar(halladas, facturaQuePregunta(partes.factura()));
  watch([() => partes.factura().numero, partes.clienteId], () => (partes.enlace.otra.value = {}));
  const falta = computed(() => {
    const mensaje = faltaParaElegirVentas(partes.factura(), partes.donde().cajaId);
    return mensaje && `${mensaje} Para elegirlas no hace falta llenar renglones ni pago.`;
  });
  return {
    pregunta,
    ventasDelCliente: usarVentasDelCliente(partes),
    falta,
    elegir: () => pregunta.elegir(facturaQuePregunta(partes.factura())),
  };
}

export type LigaDeLaVenta = ReturnType<typeof usarLigaDeLaVenta>;
