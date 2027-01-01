import { computed, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarPreguntaDeVenta } from '@/modulos/core/composables/usar-pregunta-de-venta';
import { textoDeListo } from '@/modulos/core/utilidades/ventas-del-dia';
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
  /** La misma confirmación del tipo de factura que al registrar; `false` si prefiere corregirlo. */
  confirmarElTipo: () => Promise<boolean>;
  alLigar: (registrada: Venta | VentaLigadaSinAcceso) => unknown;
}

const facturaQuePregunta = (factura: FacturaEnEdicion) => ({
  totalCentavos: aCentavos(sinMiles(factura.total).trim()) ?? 0,
  fecha: factura.fechaDeEmision,
  localidadId: factura.localidadId,
});

async function ligar(partes: Partes, respuesta: RespuestaSobreLasVentas): Promise<void> {
  const clienteId = partes.clienteId() ?? '';
  const donde = { ...partes.donde(), clienteId, claveDeIdempotencia: crypto.randomUUID() };
  const pedida = facturaDeVentasAnotadas(partes.factura(), donde, respuesta);
  const registrada = await apiVentas.registrarConFactura(pedida);
  const numero = ('numeroImpreso' in registrada && registrada.numeroImpreso) || registrada.numero;
  const factura = `${pedida.serie}-${pedida.numero}`;
  const listo = pedida.facturaDelDia
    ? textoDeListo(pedida.ventasAnotadas!.length, factura)
    : `Listo. La venta n.º ${numero} quedó con su factura ${factura}.`;
  usarAvisos().exito(listo);
  await partes.alLigar(registrada);
}

/** Las ventas sin factura del cliente elegido, para avisarlo antes de que escriba los renglones. */
function usarVentasDelCliente(partes: Partes) {
  const cuantas = ref(0);
  /** Alguna, del cliente o sin cliente, puede ser la de esta factura. */
  const hayAlguna = ref(false);
  /** Solo vale la respuesta de la última búsqueda. */
  let ultima = 0;
  watch(
    () => [partes.clienteId(), partes.factura().fechaDeEmision] as const,
    async ([clienteId, fecha]) => {
      const propia = ++ultima;
      cuantas.value = 0;
      hayAlguna.value = false;
      if (!clienteId || !fecha) return;
      const halladas = await apiLigas.porLigar(clienteId, fecha).catch(() => null);
      if (!halladas || propia !== ultima) return;
      cuantas.value = halladas.delCliente ?? 0;
      hayAlguna.value = halladas.ventas.length > 0;
    },
  );
  return { cuantas, hayAlguna };
}

/** «Es otra venta» se contestó sobre esos datos: si cambian, se vuelve a preguntar. */
function olvidarLoContestado({ factura, clienteId, enlace }: Partes): void {
  const datos = [() => factura().numero, () => factura().total, () => factura().fechaDeEmision, clienteId];
  watch(datos, () => (enlace.otra.value = {}));
}

const buscarPara =
  ({ clienteId, factura }: Partes) =>
  (dia?: string) => {
    const { fechaDeEmision, localidadId } = factura();
    return apiLigas.porLigar(clienteId()!, fechaDeEmision, { dia, localidadId });
  };

/** La pregunta de la venta ya anotada en «Venta con factura»: con «sí» no se crea venta ni se cobra. */
export function usarLigaDeLaVenta(partes: Partes) {
  const pregunta = usarPreguntaDeVenta({
    buscar: buscarPara(partes),
    responder: async (respuesta, desdeElAviso) => {
      if (desdeElAviso && !(await partes.confirmarElTipo())) return false;
      if (!respuesta.esOtraVenta) return ligar(partes, respuesta);
      partes.enlace.otra.value = respuesta;
      void partes.repetir();
    },
  });
  partes.enlace.preguntar = (halladas) => pregunta.preguntar(halladas, facturaQuePregunta(partes.factura()));
  olvidarLoContestado(partes);
  const delCliente = usarVentasDelCliente(partes);
  const falta = computed(() => {
    const mensaje = faltaParaElegirVentas(partes.factura(), partes.donde().cajaId);
    return mensaje && `${mensaje} Para elegirlas no hace falta llenar renglones ni pago.`;
  });
  return {
    pregunta,
    ventasDelCliente: delCliente.cuantas,
    puedeEstarAnotada: delCliente.hayAlguna,
    falta,
    elegir: () => pregunta.elegir(facturaQuePregunta(partes.factura())),
  };
}

export type LigaDeLaVenta = ReturnType<typeof usarLigaDeLaVenta>;
