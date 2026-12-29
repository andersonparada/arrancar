import type { PagoDeCompensacionHecho } from '../../../../core/contratos/cuentas-por-pagar-compensaciones.contratos.js';
import type { RenglonDeCompensacion } from '../../../dominio/compensaciones/compensacion.js';
import { sumaDeLineas } from '../../../dominio/compensaciones/reglas.js';
import { etiquetaDe } from '../../../dominio/documento-por-cobrar.js';
import type { CompensacionNueva } from '../../puertos/puertos-de-compensaciones.js';
import type { DependenciasDeCompensaciones } from './dependencias-de-compensaciones.js';
import type { CompensacionPorRegistrar } from './peticion-de-compensacion.js';
import type { LoQueSeCobra } from './revisar-lo-que-se-cobra.js';

export interface CompensacionPorGuardar {
  pedido: CompensacionPorRegistrar;
  hash: string;
  terceroId: string;
  numero: { numero: number; anio: number };
  pagado: PagoDeCompensacionHecho;
  revisado: LoQueSeCobra;
  cobroId: string;
  avisoDelUmbral: CompensacionNueva['avisoDelUmbral'];
}

/** La fila que une las dos mitades y la constancia de lo que rebajó cada lado. @returns su id. */
export async function guardarLaCompensacion(
  { compensaciones }: Pick<DependenciasDeCompensaciones, 'compensaciones'>,
  por: CompensacionPorGuardar,
): Promise<string> {
  const id = crypto.randomUUID();
  await compensaciones.agregar({ id, ...filaDe(por) }, [...porCobrar(por), ...porPagar(por)]);
  return id;
}

function filaDe({ pedido, hash, terceroId, numero, pagado, cobroId, avisoDelUmbral }: CompensacionPorGuardar) {
  const { clienteId, proveedorId, fecha, claveDeIdempotencia } = pedido;
  return {
    ...{ terceroId, clienteId, proveedorId, cobroId, fecha, claveDeIdempotencia, hashDelContenido: hash },
    ...{ pagoId: pagado.pagoId, contrasenaCreadaId: pagado.contrasenaCreadaId },
    ...{ numero: numero.numero, anioDeNumero: numero.anio, montoCentavos: sumaDeLineas(pedido.porCobrar) },
    ...{ avisoDelUmbral, sumaDelMesCentavos: pagado.bancarizacion.sumaDelMesCentavos },
    ...acuerdoDe(pedido),
    sinRetencionPorCobrarConfirmada: pedido.confirmoSinRetencionPorCobrar,
    sinRetencionPorPagarConfirmada: pedido.confirmoSinRetencionPorPagar,
  } satisfies Omit<CompensacionNueva, 'id'>;
}

const acuerdoDe = (pedido: CompensacionPorRegistrar) => ({
  referenciaDelAcuerdo: pedido.referenciaDelAcuerdo,
  tipoDeRespaldo: pedido.tipoDeRespaldo,
  numeroDeRespaldo: pedido.numeroDeRespaldo ?? null,
  fechaDeRespaldo: pedido.fechaDeRespaldo ?? null,
  motivoDeLaFecha: pedido.motivoDeLaFecha ?? null,
  observaciones: pedido.observaciones ?? null,
});

const porCobrar = ({ pedido, revisado }: CompensacionPorGuardar): RenglonDeCompensacion[] =>
  pedido.porCobrar.map(({ cargoId, montoCentavos }) => {
    const { documento, saldoCentavos } = revisado.cargos.get(cargoId)!;
    return {
      ...{ lado: 'por_cobrar', documentoId: cargoId, etiqueta: etiquetaDe(documento), montoCentavos },
      ...{ saldoAnteriorCentavos: saldoCentavos, retencionCentavos: 0, autorizadoPor: null },
    };
  });

const porPagar = ({ pagado }: CompensacionPorGuardar): RenglonDeCompensacion[] =>
  pagado.renglones.map((renglon) => ({
    ...{ lado: 'por_pagar', documentoId: renglon.cargoId, etiqueta: renglon.etiqueta },
    ...{ montoCentavos: renglon.montoCentavos, saldoAnteriorCentavos: renglon.saldoAnteriorCentavos },
    ...{ retencionCentavos: renglon.retencionDescontadaCentavos, autorizadoPor: renglon.autorizadoPor },
  }));
