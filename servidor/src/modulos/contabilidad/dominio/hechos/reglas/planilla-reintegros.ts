import '../../../../core/contratos/planilla.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { formaSegunBancos, lineaDeBanco } from './ayudas-de-reglas.js';
import { glosaDe } from './glosas.js';
import { lineaDelRolDeOrigen } from './planilla-origen-de-descuentos.js';
import { nombreEnGlosa } from './nombres-en-glosas.js';

export const RECURSO_DE_REINTEGROS_DE_PLANILLA = 'planilla.reintegros';

type Registrado = EventosDominio['planilla.reintegro_registrado'];

/** De dónde salió: la caja de planilla si fue en efectivo y, si no, el banco. */
function salidaDelDinero(evento: EventoParaRegla, datos: Registrado) {
  if (datos.forma === 'efectivo') {
    return { rol: 'caja_general_de_planilla' as const, debe: 0, haber: datos.montoCentavos };
  }
  if (!datos.cuentaBancariaId) throw new HechoIncompleto(evento.nombre, 'cuentaBancariaId');
  return lineaDeBanco(datos.cuentaBancariaId, { haber: datos.montoCentavos });
}

/**
 * Un reintegro: se le devuelve lo descontado de más. Con la planilla (`en_planilla`) no hay partida al registrarlo: sale en la
 * planilla aprobada (Debe el rol de origen / Haber sueldos por pagar). Por Bancos, Debe el rol de origen, con el tercero o el
 * beneficiario y la reserva / Haber el banco o, en efectivo a quien ya no trabaja aquí, la caja de planilla. Nunca va a gasto ni a costo: no es salario (NIIF para las PYMES 2.42; E2).
 */
export class ReglaDeReintegroDePlanillaRegistrado implements ReglaDeHecho {
  readonly nombres = ['planilla.reintegro_registrado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Registrado>(evento);
    if (datos.forma === 'en_planilla' || datos.montoCentavos <= 0) {
      return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    }
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Reintegro de un descuento al trabajador (${nombreEnGlosa(datos.forma)})`),
        origen: { modulo: RECURSO_DE_REINTEGROS_DE_PLANILLA, documentoId: datos.movimientoDeDescuentoId },
        lineas: [lineaDelRolDeOrigen(datos, { debe: datos.montoCentavos }), salidaDelDinero(evento, datos)],
      },
    };
  }
}

/** Anular un reintegro: cancela o reversa su partida según Bancos; si iba con la planilla y no se había tomado, no hay. */
export class ReglaDeReintegroDePlanillaAnulado implements ReglaDeHecho {
  readonly nombres = ['planilla.reintegro_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.reintegro_anulado']>(evento);
    if (datos.forma === 'en_planilla') return { tipo: 'sin_partida', fechaDelHecho: datos.fechaDeAnulacion };
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fechaDeAnulacion,
        origen: { modulo: RECURSO_DE_REINTEGROS_DE_PLANILLA, documentoId: datos.movimientoDeDescuentoId },
        cancelacion: formaSegunBancos(datos.anulacionEnBancos),
        motivo: 'Reintegro de un descuento anulado',
      },
    };
  }
}
