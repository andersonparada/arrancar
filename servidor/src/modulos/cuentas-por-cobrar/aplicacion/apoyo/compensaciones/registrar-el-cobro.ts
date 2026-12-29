import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AplicacionDeCompensacionEnElEvento } from '../../../../core/contratos/cuentas-por-cobrar-compensaciones.contratos.js';
import type { CobroDeCompensacion } from '../../../dominio/cobros/cobro.js';
import { sumaDeLineas } from '../../../dominio/compensaciones/reglas.js';
import { fechasDeEfecto, type FechasDeEfecto } from '../cobros/fechas-de-efecto.js';
import { CORRELATIVO_DE_COBROS_INTERNOS } from '../saldos-iniciales/dependencias-de-saldos-iniciales.js';
import type { DependenciasDeCompensaciones } from './dependencias-de-compensaciones.js';
import type { CompensacionPorRegistrar } from './peticion-de-compensacion.js';
import type { LoQueSeCobra } from './revisar-lo-que-se-cobra.js';

export interface CobroPorRegistrar {
  pedido: CompensacionPorRegistrar;
  revisado: LoQueSeCobra;
  /** El número de la compensación: queda como referencia del cobro. */
  numero: string;
}

export interface CobroDeLaCompensacion {
  cobro: CobroDeCompensacion;
  /** Lo aplicado a cada cargo y desde qué día cuenta. */
  aplicaciones: AplicacionDeCompensacionEnElEvento[];
  avisos: string[];
}

/**
 * La mitad por cobrar: un cobro sin dinero ni recibo, de forma `compensacion`, aplicado entero a los cargos. No publica
 * eventos de cobro: la compensación lleva su propia partida.
 */
export async function registrarElCobro(
  dependencias: DependenciasDeCompensaciones,
  operador: Operador,
  { pedido, revisado, numero }: CobroPorRegistrar,
): Promise<CobroDeLaCompensacion> {
  const { cargos, claseDeRecibo } = revisado;
  const rebajas = pedido.porCobrar;
  const efecto = await fechasDeEfecto(dependencias, operador, { fecha: pedido.fecha, cargos, rebajas });
  const cobro = await armar(dependencias, { pedido, numero, claseDeRecibo });
  await dependencias.cobros.agregar(cobro);
  const aplicadas = aplicaciones(pedido, efecto);
  await dependencias.cobros.agregarAplicaciones(cobro, aplicadas);
  for (const { documento } of cargos.values()) {
    if (documento.documentoId) await dependencias.libro.marcar(operador, documento.documentoId, true);
  }
  return { cobro, aplicaciones: aplicadas, avisos: efecto.avisos };
}

const aplicaciones = ({ porCobrar }: CompensacionPorRegistrar, efecto: FechasDeEfecto) =>
  porCobrar.map((linea) => ({ ...linea, fecha: efecto.de(linea.cargoId) }));

async function armar(
  { correlativos }: DependenciasDeCompensaciones,
  por: {
    pedido: CompensacionPorRegistrar;
    numero: string;
    claseDeRecibo: CobroDeCompensacion['claseDeRecibo'];
  },
): Promise<CobroDeCompensacion> {
  const { pedido, numero, claseDeRecibo } = por;
  const interno = await correlativos.siguiente(CORRELATIVO_DE_COBROS_INTERNOS, pedido.fecha);
  return {
    id: crypto.randomUUID(),
    clienteId: pedido.clienteId,
    ...{ numeracionId: null, numero: interno.numero, anioDeNumero: interno.anio, numeroImpreso: null },
    ...{ forma: 'compensacion', medio: null, fecha: pedido.fecha, montoCentavos: sumaDeLineas(pedido.porCobrar) },
    ...{ movimientoId: null, referencia: numero, bancoDelCheque: null, anticipo: null, claseDeRecibo },
    ...{ grupoDePagoId: null, saldoAnteriorCentavos: null, saldoNuevoCentavos: null },
  };
}
