import '../../../../core/contratos/cuentas-por-pagar.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import { nombreEnGlosa } from './nombres-en-glosas.js';

export const RECURSO_DE_REINTEGROS = 'cuentas-por-pagar.reintegros';

type DatosDelReintegro = EventosDominio['cuentas-por-pagar.reintegro_registrado'];

/** El cobro entra al banco del depósito (con su llave y auxiliar) o, en efectivo, a la caja chica. */
function lineaDelCobro(datos: DatosDelReintegro): LineaPlanificada {
  const { montoCentavos: debe, cuentaBancariaId } = datos;
  if (datos.efecto !== 'banco') return { rol: 'efectivo_para_pagos', debe, haber: 0 };
  if (!cuentaBancariaId) return { rol: 'cuenta_bancaria', debe, haber: 0 };
  return { rol: 'cuenta_bancaria', llave: cuentaBancariaId, cuentaBancariaId, debe, haber: 0 };
}

/**
 * El proveedor devolvió saldo a favor de sus notas (un cobro): entra al banco (o, en efectivo, al efectivo para pagos, el mismo rol de donde sale un pago en efectivo; `caja_chica` es de un módulo que puede estar apagado y su cuenta de control no tiene fondo que lo explique) y baja
 * el saldo a favor que la empresa tenía en Proveedores. El depósito va a la cuenta bancaria del evento
 * (un evento viejo sin ella usa el enlace general de `cuenta_bancaria`).
 */
export class ReglaDeReintegroRegistrado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-pagar.reintegro_registrado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-pagar.reintegro_registrado']>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const monto = datos.montoCentavos;
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Reintegro ${datos.numero} del proveedor (${nombreEnGlosa(datos.forma)})`),
        origen: { modulo: RECURSO_DE_REINTEGROS, documentoId: datos.reintegroId },
        lineas: [lineaDelCobro(datos), { rol: 'proveedores', proveedorId: datos.proveedorId, debe: 0, haber: monto }],
      },
    };
  }
}

/** Anular un reintegro: sin inverso en Bancos se cancela (o veto si cerró); con inverso o en efectivo, se reversa. */
export class ReglaDeReintegroAnulado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-pagar.reintegro_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-pagar.reintegro_anulado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: RECURSO_DE_REINTEGROS, documentoId: datos.reintegroId },
        cancelacion:
          datos.anulacionEnBancos === 'sin_inverso' ? { forma: 'cancelar', sinVeto: false } : { forma: 'reversar' },
        motivo: 'Reintegro anulado en Cuentas por pagar',
      },
    };
  }
}
