import '../../../../core/contratos/libro-de-compras-pagos.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type ContextoDeReglas,
  type EventoParaRegla,
  type LineaPlanificada,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { RECURSO_DE_MOVIMIENTOS_DE_BANCOS } from './bancos-movimientos.js';
import { glosaDe, numeroDeDocumento } from './glosas.js';
import { LLAVE_DE_RECUPERACION } from './recuperacion-de-costos.js';

export const RECURSO_DE_PAGOS_DE_COMPRA = 'libro-de-compras.pagos';
const RETENCIONES_ABSORBIDAS = 'libro-de-compras.pagos-absorbidos';

type Pago = EventosDominio['libro-de-compras.pago_registrado'];
type Lado = 'debe' | 'haber';

const en = (lado: Lado, monto: number) => (lado === 'debe' ? { debe: monto, haber: 0 } : { debe: 0, haber: monto });

const opuesto = (lado: Lado): Lado => (lado === 'debe' ? 'haber' : 'debe');

/** La cuenta por la que salió (o entró) el dinero, según con qué se pagó. */
function cuentaDelDinero(datos: Pago, contexto: ContextoDeReglas): Omit<LineaPlanificada, 'debe' | 'haber'> {
  const { movimientoBancario: movimiento, forma } = datos;
  if (movimiento) return { rol: 'concepto_bancario', llave: movimiento.conceptoId, terceroId: movimiento.terceroId };
  if (forma === 'efectivo') {
    return { rol: datos.conDineroGuardado ? 'salidas_por_clasificar' : 'efectivo_de_compras_pagadas' };
  }
  if (forma === 'banco') return { rol: 'banco_de_compras_pagadas' };
  if (forma === 'propietario') {
    const esSociedad = contexto.tipoDePersona === 'juridica';
    return { rol: esSociedad ? 'cuentas_por_pagar_a_socios' : 'aportes_del_propietario' };
  }
  return { rol: 'compras_pagadas_por_aclarar' };
}

/** Con movimiento de Bancos, la cuenta es la que ese movimiento cargó de verdad (y cambia si fue de otro año). */
function segunElMovimiento(datos: Pago, lado: Lado): Pick<PartidaPlanificada, 'segunElOrigen'> {
  if (!datos.movimientoBancario) return {};
  const todo = en(lado, datos.montoCentavos);
  return {
    segunElOrigen: {
      origen: { modulo: RECURSO_DE_MOVIMIENTOS_DE_BANCOS, documentoId: datos.movimientoBancario.movimientoId },
      lado,
      conservarBalance: true,
      ejercicioAnterior: [{ rol: 'otros_ingresos', llave: LLAVE_DE_RECUPERACION, ...todo }],
      recogidoPorLaApertura: [{ rol: 'apertura_por_regularizar', ...todo }],
    },
  };
}

/** Lo que baja (o vuelve a subir) de Proveedores, y la retención que la empresa absorbe. */
function deLaDeuda(datos: Pago, lado: Lado): LineaPlanificada[] {
  const absorbido = datos.tratoDeLaRetencion === 'absorbida' ? datos.retencionNoPracticadaCentavos : 0;
  const proveedor = { rol: 'proveedores' as const, proveedorId: datos.proveedorId };
  const deuda = { ...proveedor, ...en(lado, datos.montoCentavos - absorbido) };
  return absorbido > 0 ? [deuda, { rol: 'perdidas_no_deducibles', ...en(lado, absorbido) }] : [deuda];
}

const glosaDelPago = (datos: Pago) =>
  glosaDe(
    `${datos.sentido === 'pago' ? 'Pago' : 'Devolución'} de factura ${numeroDeDocumento(datos.serie, datos.numero)}`,
  );

const origenDelPago = (pagoId: string) => ({ modulo: RECURSO_DE_PAGOS_DE_COMPRA, documentoId: pagoId });

/**
 * La factura y el pago anteriores al inicio de la empresa, cuando la compra se asienta igual en él (contabilidad iniciada
 * desde la carga): el pago también, o Proveedores quedaría debiendo lo ya pagado (LC-DP, caso 15).
 */
function pagadaAntesDelInicio(datos: Pago, { inicioDeLaEmpresa, fechaDeInicio }: ContextoDeReglas): string | null {
  if (inicioDeLaEmpresa === null || inicioDeLaEmpresa < fechaDeInicio) return null;
  const antes = datos.fecha < inicioDeLaEmpresa && datos.fechaDeEmision < inicioDeLaEmpresa;
  return antes ? inicioDeLaEmpresa : null;
}

function partidaDelPago(datos: Pago, contexto: ContextoDeReglas): PartidaPlanificada {
  const ladoDeuda: Lado = datos.sentido === 'pago' ? 'debe' : 'haber';
  const ladoDinero = opuesto(ladoDeuda);
  const deuda = deLaDeuda(datos, ladoDeuda);
  const comun = { glosa: glosaDelPago(datos), origen: origenDelPago(datos.pagoId) };
  const apertura = { rol: 'apertura_por_regularizar' as const, ...en(ladoDinero, datos.montoCentavos) };
  const alInicio = pagadaAntesDelInicio(datos, contexto);
  if (alInicio) return { ...comun, fechaDelHecho: alInicio, lineas: [...deuda, apertura] };
  return {
    ...comun,
    fechaDelHecho: datos.fecha,
    lineas: [...deuda, { ...cuentaDelDinero(datos, contexto), ...en(ladoDinero, datos.montoCentavos) }],
    lineasSiLlegaTarde: [...deuda, apertura],
    ...segunElMovimiento(datos, ladoDinero),
  };
}

/**
 * Un pago de una compra ya registrada (D Proveedores / H lo que pagó) o su devolución (al revés). Siempre es una partida
 * aparte de la compra, aunque sean del mismo día. Lo anterior al inicio que llega tarde, o cuya compra se asienta en el
 * inicio, va contra la apertura.
 */
export class ReglaDePagoDeCompra implements ReglaDeHecho {
  readonly nombres = ['libro-de-compras.pago_registrado'] as const;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    return { tipo: 'partida', partida: partidaDelPago(datosDelEvento<Pago>(evento), contexto) };
  }
}

/**
 * Sacar de «por aclarar» lo que ya se sabe con qué se pagó. Si el contador ya hizo su partida, no hay otra. Manda la
 * fecha del «No sé todavía»: si es anterior al inicio nunca estuvo en «por aclarar», y solo lleva partida (contra la
 * apertura) cuando el movimiento del banco es posterior; si es del inicio en adelante, se saca de «por aclarar» aunque
 * el movimiento sea anterior (un cheque en circulación), contra la apertura y con la fecha del pago.
 */
export class ReglaDePagoAclarado implements ReglaDeHecho {
  readonly nombres = ['libro-de-compras.pago_aclarado'] as const;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    const datos = datosDelEvento<Pago>(evento);
    const original = datos.fechaDelPagoAclarado ?? datos.fecha;
    const anterior = original < contexto.fechaDeInicio;
    const movimientoAnterior = datos.fecha < contexto.fechaDeInicio;
    if (datos.forma === 'contador' || (anterior && movimientoAnterior)) {
      return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    }
    return {
      tipo: 'partida',
      partida: movimientoAnterior ? contraLaApertura(datos, original) : segunElPago(datos, anterior, contexto),
    };
  }
}

const aclaracionDe = (datos: Pago) => ({
  glosa: glosaDe(`Aclaración del pago de factura ${numeroDeDocumento(datos.serie, datos.numero)}`),
  origen: origenDelPago(datos.pagoId),
});

/** El dinero salió antes del inicio y la apertura ya lo trae: solo queda vaciar «por aclarar». */
function contraLaApertura(datos: Pago, fechaDelHecho: string): PartidaPlanificada {
  const lado: Lado = datos.sentido === 'pago' ? 'haber' : 'debe';
  return {
    ...aclaracionDe(datos),
    fechaDelHecho,
    lineas: [
      { rol: 'compras_pagadas_por_aclarar', ...en(opuesto(lado), datos.montoCentavos) },
      { rol: 'apertura_por_regularizar', ...en(lado, datos.montoCentavos) },
    ],
  };
}

function segunElPago(datos: Pago, anterior: boolean, contexto: ContextoDeReglas): PartidaPlanificada {
  const lado: Lado = datos.sentido === 'pago' ? 'haber' : 'debe';
  const rol = anterior ? ('apertura_por_regularizar' as const) : ('compras_pagadas_por_aclarar' as const);
  return {
    ...aclaracionDe(datos),
    fechaDelHecho: datos.fecha,
    lineas: [
      { rol, ...en(opuesto(lado), datos.montoCentavos) },
      { ...cuentaDelDinero(datos, contexto), ...en(lado, datos.montoCentavos) },
    ],
    ...segunElMovimiento(datos, lado),
  };
}

/** Un pago que se quita: su partida se anula, o se reversa si el mes ya cerró. */
export class ReglaDePagoAnulado implements ReglaDeHecho {
  readonly nombres = ['libro-de-compras.pago_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['libro-de-compras.pago_anulado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: origenDelPago(datos.pagoId),
        cancelacion: { forma: 'cancelar', sinVeto: true },
        motivo: 'Pago quitado de una factura',
      },
    };
  }
}

/** La factura anulada ya no deja la pérdida de la retención que se absorbió: esa parte vuelve a Proveedores. */
export class ReglaDeRetencionAbsorbidaRevertida implements ReglaDeHecho {
  readonly nombres = ['libro-de-compras.retencion_absorbida_revertida'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['libro-de-compras.retencion_absorbida_revertida']>(evento);
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe('Retención absorbida de una factura anulada'),
        origen: { modulo: RETENCIONES_ABSORBIDAS, documentoId: datos.pagoId },
        lineas: [
          { rol: 'proveedores', proveedorId: datos.proveedorId, ...en('debe', datos.montoCentavos) },
          { rol: 'perdidas_no_deducibles', ...en('haber', datos.montoCentavos) },
        ],
      },
    };
  }
}

/** Se quitó el pago de una factura anulada: la partida que devolvió la pérdida a Proveedores también se cancela. */
export class ReglaDeRetencionAbsorbidaAnulada implements ReglaDeHecho {
  readonly nombres = ['libro-de-compras.retencion_absorbida_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['libro-de-compras.retencion_absorbida_anulada']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: RETENCIONES_ABSORBIDAS, documentoId: datos.pagoId },
        cancelacion: { forma: 'cancelar', sinVeto: true },
        motivo: 'Pago quitado de una factura anulada',
      },
    };
  }
}

export const reglasDePagosDeCompras = (): ReglaDeHecho[] => [
  new ReglaDePagoDeCompra(),
  new ReglaDePagoAclarado(),
  new ReglaDePagoAnulado(),
  new ReglaDeRetencionAbsorbidaRevertida(),
  new ReglaDeRetencionAbsorbidaAnulada(),
];
