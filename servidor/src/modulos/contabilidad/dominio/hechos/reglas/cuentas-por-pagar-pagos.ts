import '../../../../core/contratos/cuentas-por-pagar.contratos.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  type CancelacionPlanificada,
  type ContextoDeReglas,
  type EventoParaRegla,
  type LineaPlanificada,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import { nombreEnGlosa } from './nombres-en-glosas.js';

export const RECURSO_DE_PAGOS = 'cuentas-por-pagar.pagos';

type EfectoDePago = EventosDominio['cuentas-por-pagar.pago_registrado']['efecto'];

/**
 * De dónde sale el dinero de un pago según su efecto (§7); un pago con banco o con tarjeta sin cuenta es un evento
 * incompleto. Con tarjeta el haber es la cuenta de la tarjeta (un pasivo): su cuenta contable la fija la tarjeta misma.
 */
function haberDelPago(
  datos: EventosDominio['cuentas-por-pagar.pago_registrado'],
  nombre: string,
): Pick<LineaPlanificada, 'rol' | 'llave' | 'cuentaBancariaId'> {
  const roles: Record<Exclude<EfectoDePago, 'banco' | 'tarjeta'>, RolDeCuenta> = {
    transitoria_por_aplicar: 'pagos_por_aplicar',
    efectivo: 'efectivo_para_pagos',
    apertura: 'puente_de_apertura',
    correccion_de_error: 'apertura_por_regularizar',
  };
  if (datos.efecto !== 'banco' && datos.efecto !== 'tarjeta') return { rol: roles[datos.efecto] };
  if (!datos.cuentaBancariaId) throw new HechoIncompleto(nombre, 'cuentaBancariaId');
  return { rol: 'cuenta_bancaria', llave: datos.cuentaBancariaId, cuentaBancariaId: datos.cuentaBancariaId };
}

type Haber = ReturnType<typeof haberDelPago>;

/** El cheque de apertura cuyo dinero ya salió del banco en la contabilidad. */
const YA_SALIO: Haber = { rol: 'apertura_por_regularizar' };

/**
 * Las líneas de un pago. Un cheque de apertura anterior al inicio ya está en el saldo del banco de la apertura: ligarlo
 * con ella armada va contra la transitoria; y el que se desligó y se vuelve a ligar ya salió del banco.
 */
function lineasDelPago(
  datos: EventosDominio['cuentas-por-pagar.pago_registrado'],
  {
    contexto,
    conHaber,
    nombre,
  }: { contexto: ContextoDeReglas; conHaber: (haber: Haber) => LineaPlanificada[]; nombre: string },
): Pick<PartidaPlanificada, 'lineas' | 'lineasSiLlegaTarde'> {
  const delCheque = datos.forma === 'cheque_de_apertura';
  const delInicio = datos.fecha >= contexto.fechaDeInicio;
  if (delCheque && delInicio && datos.chequeYaDesligado) return { lineas: conHaber(YA_SALIO) };
  const lineas = conHaber(haberDelPago(datos, nombre));
  return delCheque && !delInicio ? { lineas, lineasSiLlegaTarde: conHaber(YA_SALIO) } : { lineas };
}

/** La cuenta bancaria del cheque de apertura cuyo pago se asentó contra la transitoria; `null` en los demás pagos. */
export function chequeQueNoBajoElBanco(alta: EventoParaRegla, { fechaDeInicio }: ContextoDeReglas): string | null {
  const datos = datosDelEvento<EventosDominio['cuentas-por-pagar.pago_registrado']>(alta);
  if (datos.forma !== 'cheque_de_apertura') return null;
  return datos.fecha < fechaDeInicio || datos.chequeYaDesligado ? datos.cuentaBancariaId : null;
}

/**
 * Un pago a un proveedor: baja Proveedores por lo que se pagó, en quetzales (`montoEnQuetzalesCentavos`; `montoCentavos` viene en la moneda de los cargos) y sale del banco, de los pagos por aplicar, del efectivo
 * para pagos, de la puente de apertura o, en la corrección de un error, de la transitoria `apertura_por_regularizar`
 * (V-4). La retención descontada es informativa y no se usa. Se fecha el día del cheque, aunque esté posfechado.
 */
export class ReglaDePagoRegistrado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-pagar.pago_registrado'] as const;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-pagar.pago_registrado']>(evento);
    const monto = datos.montoEnQuetzalesCentavos;
    if (monto <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const proveedores = { rol: 'proveedores' as const, proveedorId: datos.proveedorId, debe: monto, haber: 0 };
    const conHaber = (haber: Haber) => [proveedores, { ...haber, debe: 0, haber: monto }];
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Pago ${datos.numero} a proveedor (${nombreEnGlosa(datos.forma)})`),
        origen: { modulo: RECURSO_DE_PAGOS, documentoId: datos.pagoId },
        ...lineasDelPago(datos, { contexto, conHaber, nombre: evento.nombre }),
      },
    };
  }
}

/**
 * Reaplicar un pago a otros cargos del mismo proveedor no mueve dinero ni cambia la cuenta de Proveedores (un pago es
 * de un solo proveedor y de una sola categoría): no lleva partida.
 */
export class ReglaDePagoReaplicado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-pagar.pago_reaplicado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-pagar.pago_reaplicado']>(evento);
    return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
  }
}

/** Cómo se deshace un pago según lo que hizo Bancos; al desligar un cheque de apertura, el cheque sigue en el banco. */
function formaDeDeshacer({ anulacionEnBancos, efecto }: EventosDominio['cuentas-por-pagar.pago_anulado']) {
  if (anulacionEnBancos === 'sin_inverso') return { forma: 'cancelar', sinVeto: false } as const;
  const desligado = anulacionEnBancos === null && efecto === 'banco';
  const ajustes = { periodoDeclarado: false, bancoALaTransitoria: true };
  return { forma: 'reversar', ...(desligado ? { ajustes } : {}) } as const;
}

/** Anular un pago: sin inverso en Bancos «nunca existió» (se cancela, o veto si cerró); con inverso o sin movimiento, se reversa. */
export class ReglaDePagoAnulado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-pagar.pago_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-pagar.pago_anulado']>(evento);
    const cancelacion: CancelacionPlanificada = {
      fechaDelHecho: datos.fecha,
      origen: { modulo: RECURSO_DE_PAGOS, documentoId: datos.pagoId },
      cancelacion: formaDeDeshacer(datos),
      motivo: 'Pago anulado en Cuentas por pagar',
    };
    return { tipo: 'cancelacion', cancelacion };
  }
}
