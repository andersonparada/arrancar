import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { CargoParaCobrar, RetencionPorDescontar } from '../../servicios/tipos-de-cobros';
import { excesoPorRetencion, retenidoPorCargo } from './neto-de-retencion';
import { pideClaseDelAnticipo, resumenDelCobro, type EdicionDeCobro } from './edicion-de-cobro';

type Errores = Record<string, string>;

/** Los datos que faltan antes de poder enviar: el cliente y, si hay dinero, cómo se recibió. */
function erroresDeLoBasico(edicion: EdicionDeCobro): Errores {
  const errores: Errores = {};
  if (!edicion.clienteId) errores.clienteId = 'Elija el cliente que pagó.';
  if (edicion.forma === 'solo_retenciones') return errores;
  if (!edicion.medio) errores.medio = 'Elija cómo se recibió el dinero.';
  if (edicion.forma === 'deposito' && !edicion.cuentaBancariaId) {
    errores.cuentaBancariaId = 'Elija la cuenta donde se depositó.';
  }
  return errores;
}

/** La referencia y el banco que piden el cheque, la transferencia y la tarjeta cuando no pasan por el banco. */
function erroresDelMedio(edicion: EdicionDeCobro): Errores {
  const errores: Errores = {};
  if (edicion.forma !== 'directo' || !edicion.medio || edicion.medio === 'efectivo') return errores;
  if (!edicion.referencia.trim())
    errores.referencia = 'Escriba el número del cheque, de la transferencia o de la tarjeta.';
  if (edicion.medio === 'cheque' && !edicion.bancoDelCheque.trim())
    errores.bancoDelCheque = 'Escriba el banco del cheque.';
  return errores;
}

/** El error del monto que se cobra a una factura, o `undefined` si está bien. */
function errorDelMontoDeLaFactura(
  monto: string,
  cargo: CargoParaCobrar | undefined,
  retenidoCentavos = 0,
): string | undefined {
  const centavos = aCentavos(monto);
  if (centavos === null || centavos <= 0) return 'Escriba un monto mayor que cero, con hasta dos decimales.';
  return cargo && excesoDeLaFactura(monto, cargo, retenidoCentavos);
}

/** Con retención se dice cuánto falta en dinero; sin ella, que pasa de lo que debe. */
function excesoDeLaFactura(monto: string, cargo: CargoParaCobrar, retenidoCentavos: number): string | undefined {
  const conRetencion = excesoPorRetencion(monto, cargo, retenidoCentavos);
  if (conRetencion) return conRetencion;
  if ((aCentavos(monto) ?? 0) <= (aCentavos(cargo.saldo) ?? 0)) return undefined;
  return 'No puede cobrar más de lo que debe esta factura.';
}

/** Lo que se cobra a cada factura: un importe válido y que no pase de lo que debe. */
function erroresDeLasFacturas(
  edicion: EdicionDeCobro,
  cargos: CargoParaCobrar[],
  retenciones: RetencionPorDescontar[],
): Errores {
  const errores: Errores = {};
  if (edicion.forma === 'solo_retenciones') return errores;
  const retenidos = retenidoPorCargo(edicion, retenciones, cargos);
  for (const [cargoId, monto] of Object.entries(edicion.aplicado)) {
    if (monto.trim() === '') continue;
    const cargo = cargos.find(({ id }) => id === cargoId);
    const error = errorDelMontoDeLaFactura(monto, cargo, retenidos[cargoId]);
    if (error) errores[`cargo-${cargoId}`] = error;
  }
  return errores;
}

/** El anticipo: sin facturas que cubrir, hay que decir si es de un bien o de un servicio y, en un servicio, hasta cuándo. */
function erroresDelAnticipo(edicion: EdicionDeCobro): Errores {
  const resumen = resumenDelCobro(edicion);
  if (!resumen.esAnticipo) return {};
  const faltaLaClase = pideClaseDelAnticipo(edicion, resumen) && !edicion.claseDelSaldo;
  return {
    ...(faltaLaClase ? { claseDelSaldoAFavor: 'Diga qué documento entregará por la venta.' } : {}),
    ...erroresDeLoQueSeAnticipa(edicion),
  };
}

function erroresDeLoQueSeAnticipa(edicion: EdicionDeCobro): Errores {
  if (!edicion.naturaleza)
    return {
      naturaleza: 'Este dinero no cubre ninguna factura: diga si es un anticipo por un bien o por un servicio.',
    };
  if (edicion.naturaleza === 'servicio' && !edicion.fechaPactada) {
    return { fechaPactada: 'Escriba la fecha en que se prestará el servicio.' };
  }
  return {};
}

/** La retención que no trae documento tiene que decir de qué saldo inicial es. */
function erroresDeLasRetenciones(edicion: EdicionDeCobro, disponibles: RetencionPorDescontar[]): Errores {
  const sinDocumento = disponibles.filter(
    ({ id, documentoId }) => !documentoId && edicion.retencionesElegidas.includes(id),
  );
  if (sinDocumento.every(({ id }) => edicion.cargosDeRetencion[id])) return {};
  return { retenciones: 'Diga de qué factura o nota de débito es cada retención marcada.' };
}

const MENSAJE_DE_CUENTA_FALLIDA =
  'No se pudo traer lo que debe el cliente. Pulse «Reintentar» antes de registrar el cobro.';

/** Lo que no hace falta mandar al servidor para saber que está mal. */
export function erroresDelCobro(
  edicion: EdicionDeCobro,
  cargos: CargoParaCobrar[],
  { fallaLaCuenta = false, retenciones = [] as RetencionPorDescontar[] } = {},
): Errores {
  if (fallaLaCuenta && edicion.clienteId) return { cargos: MENSAJE_DE_CUENTA_FALLIDA };
  const errores: Errores = {
    ...erroresDeLoBasico(edicion),
    ...erroresDelMedio(edicion),
    ...erroresDeLasFacturas(edicion, cargos, retenciones),
    ...erroresDelAnticipo(edicion),
    ...erroresDeLasRetenciones(edicion, retenciones),
  };
  const dinero = erroresDelDinero(edicion);
  // Lo que sobra por una retención se corrige en la factura, no en el monto recibido.
  if (noCabePorRetencion(edicion, cargos, retenciones)) delete dinero.monto;
  return { ...errores, ...dinero };
}

function noCabePorRetencion(
  edicion: EdicionDeCobro,
  cargos: CargoParaCobrar[],
  retenciones: RetencionPorDescontar[],
): boolean {
  if (edicion.forma === 'solo_retenciones') return false;
  const retenidos = retenidoPorCargo(edicion, retenciones, cargos);
  return cargos.some((cargo) => excesoPorRetencion(edicion.aplicado[cargo.id] ?? '', cargo, retenidos[cargo.id]));
}

/** Lo recibido contra lo aplicado: que haya con qué cobrar y que no se cobre de más. */
function erroresDelDinero(edicion: EdicionDeCobro): Errores {
  const errores: Errores = {};
  // Un monto mal escrito se explica tal cual: comparar contra él daría un motivo que no es.
  const malEscrito = edicion.forma === 'solo_retenciones' ? null : errorDeMonto(edicion.monto);
  if (malEscrito) return { monto: malEscrito };
  const resumen = resumenDelCobro(edicion);
  const conRetenciones = edicion.retencionesElegidas.length + edicion.retencionesNuevas.length > 0;
  if (edicion.forma === 'solo_retenciones' && !conRetenciones) {
    errores.aplicaciones = 'Elija o informe al menos una retención.';
  } else if (edicion.forma !== 'solo_retenciones' && resumen.recibidoCentavos === 0) {
    errores.aplicaciones = 'Indique cuánto cobra a cada factura o escriba el monto recibido.';
  }
  if (resumen.aplicaDeMas)
    errores.monto = 'Está cobrando a las facturas más de lo que recibió: corrija el monto recibido.';
  return errores;
}
