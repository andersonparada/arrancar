import '../../../../core/contratos/cuentas-por-pagar.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_REINTEGROS = 'cuentas-por-pagar.reintegros';

/**
 * El proveedor devolvió saldo a favor de sus notas (un cobro): entra al banco (o, en efectivo, a la caja chica) y baja
 * el saldo a favor que la empresa tenía en Proveedores. El evento no trae la cuenta bancaria del depósito: la línea usa
 * el enlace general de `cuenta_bancaria` (revisar con el primer cliente).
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
        glosa: glosaDe(`Reintegro ${datos.numero} del proveedor (${datos.forma})`),
        origen: { modulo: RECURSO_DE_REINTEGROS, documentoId: datos.reintegroId },
        lineas: [
          { rol: datos.efecto === 'banco' ? 'cuenta_bancaria' : 'caja_chica', debe: monto, haber: 0 },
          { rol: 'proveedores', proveedorId: datos.proveedorId, debe: 0, haber: monto },
        ],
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
