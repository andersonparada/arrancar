import '../../../../core/contratos/cuentas-por-pagar.contratos.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { DestinoDelFaltanteDesconocido } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_RETIROS = 'cuentas-por-pagar.retiros';
export const RECURSO_DE_LIQUIDACIONES = 'cuentas-por-pagar.liquidaciones-de-retiros';

/** Retirar efectivo para pagos: sale del banco y queda como efectivo para pagos (sigue siendo de la empresa). */
export class ReglaDeRetiroRegistrado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-pagar.retiro_registrado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-pagar.retiro_registrado']>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const monto = datos.montoCentavos;
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Retiro de efectivo ${datos.numero} (${datos.custodio})`),
        origen: { modulo: RECURSO_DE_RETIROS, documentoId: datos.retiroId },
        lineas: [
          { rol: 'efectivo_para_pagos', debe: monto, haber: 0 },
          {
            rol: 'cuenta_bancaria',
            llave: datos.cuentaBancariaId,
            cuentaBancariaId: datos.cuentaBancariaId,
            debe: 0,
            haber: monto,
          },
        ],
      },
    };
  }
}

/** Anular un retiro sin pagos: sin inverso en Bancos se cancela (o veto si cerró); con inverso, se reversa. */
export class ReglaDeRetiroAnulado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-pagar.retiro_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-pagar.retiro_anulado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: RECURSO_DE_RETIROS, documentoId: datos.retiroId },
        cancelacion:
          datos.anulacionEnBancos === 'sin_inverso' ? { forma: 'cancelar', sinVeto: false } : { forma: 'reversar' },
        motivo: 'Retiro de efectivo anulado en Cuentas por pagar',
      },
    };
  }
}

type Liquidacion = EventosDominio['cuentas-por-pagar.retiro_liquidado'];

const ROL_DEL_FALTANTE: Record<NonNullable<Liquidacion['destinoDelFaltante']>, RolDeCuenta> = {
  cuenta_por_cobrar_al_custodio: 'cuentas_por_cobrar_a_empleados',
  perdida: 'perdidas_no_deducibles',
};

/** Lo devuelto va al banco y el faltante a su destino; todo sale de efectivo para pagos. Sin destino con faltante: error. */
function lineasDeLaLiquidacion(datos: Liquidacion): LineaPlanificada[] {
  const lineas: LineaPlanificada[] = [];
  if (datos.devueltoCentavos > 0) {
    const banco = datos.cuentaBancariaId
      ? { llave: datos.cuentaBancariaId, cuentaBancariaId: datos.cuentaBancariaId }
      : {};
    lineas.push({ rol: 'cuenta_bancaria', ...banco, debe: datos.devueltoCentavos, haber: 0 });
  }
  if (datos.faltanteCentavos > 0) {
    if (!datos.destinoDelFaltante) throw new DestinoDelFaltanteDesconocido();
    lineas.push({ rol: ROL_DEL_FALTANTE[datos.destinoDelFaltante], debe: datos.faltanteCentavos, haber: 0 });
  }
  const total = datos.devueltoCentavos + datos.faltanteCentavos;
  lineas.push({ rol: 'efectivo_para_pagos', debe: 0, haber: total });
  return lineas;
}

/**
 * Liquidar un retiro: lo devuelto vuelve al banco y el faltante va a R(cuentas_por_cobrar_a_empleados) o a
 * R(perdidas_no_deducibles) según `destinoDelFaltante` (CT-0d). Un evento anterior a CT-0d, sin destino, queda con
 * error `destino_del_faltante_desconocido` (no se adivina el destino).
 */
export class ReglaDeRetiroLiquidado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-pagar.retiro_liquidado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Liquidacion>(evento);
    if (datos.devueltoCentavos + datos.faltanteCentavos <= 0)
      return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Liquidación del retiro de efectivo ${datos.numero}`),
        origen: { modulo: RECURSO_DE_LIQUIDACIONES, documentoId: datos.retiroId },
        lineas: lineasDeLaLiquidacion(datos),
      },
    };
  }
}

/** Reabrir un retiro liquidado: se cancela o se reversa su liquidación según cómo anuló Bancos el depósito. */
export class ReglaDeRetiroReabierto implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-pagar.retiro_reabierto'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-pagar.retiro_reabierto']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: RECURSO_DE_LIQUIDACIONES, documentoId: datos.retiroId },
        cancelacion:
          datos.anulacionEnBancos === 'sin_inverso' ? { forma: 'cancelar', sinVeto: false } : { forma: 'reversar' },
        motivo: 'Retiro de efectivo reabierto en Cuentas por pagar',
      },
    };
  }
}
