import '../../../../core/contratos/planilla.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { lineaDeBanco } from './ayudas-de-reglas.js';
import { glosaDe } from './glosas.js';
import { lineaDelRolDeOrigen } from './planilla-origen-de-descuentos.js';
import { nombreEnGlosa } from './nombres-en-glosas.js';

export const RECURSO_DE_ABONOS_DE_PLANILLA = 'planilla.abonos';

type Registrado = EventosDominio['planilla.abono_registrado'];

/** A dónde entró el abono: la caja general de planilla (efectivo sin Bancos) o la cuenta del depósito (`cobro_a_trabajador`). */
function debeDelAbono(datos: Registrado, nombre: string): LineaPlanificada {
  if (datos.forma === 'efectivo') return { rol: 'caja_general_de_planilla', debe: datos.montoCentavos, haber: 0 };
  if (!datos.cuentaBancariaId) throw new HechoIncompleto(nombre, 'cuentaBancariaId');
  return lineaDeBanco(datos.cuentaBancariaId, { debe: datos.montoCentavos });
}

/**
 * Un abono: el trabajador devuelve lo que debe. Debe la caja o el banco / Haber el rol que cargó la deuda, con el tercero del
 * trabajador, con la fecha del recibido o del movimiento del banco. El depósito de Bancos que lleva origen no hace partida
 * propia: esta es la única (decisión 12 de §37.11).
 */
export class ReglaDeAbonoDePlanillaRegistrado implements ReglaDeHecho {
  readonly nombres = ['planilla.abono_registrado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Registrado>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Abono de un trabajador a su descuento (${nombreEnGlosa(datos.forma)})`),
        origen: { modulo: RECURSO_DE_ABONOS_DE_PLANILLA, documentoId: datos.movimientoDeDescuentoId },
        lineas: [debeDelAbono(datos, evento.nombre), lineaDelRolDeOrigen(datos, { haber: datos.montoCentavos })],
      },
    };
  }
}

/** Anular un abono: reversa la partida con la fecha de la anulación; la original no se toca (decisión 12). */
export class ReglaDeAbonoDePlanillaAnulado implements ReglaDeHecho {
  readonly nombres = ['planilla.abono_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.abono_anulado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fechaDeAnulacion,
        origen: { modulo: RECURSO_DE_ABONOS_DE_PLANILLA, documentoId: datos.movimientoDeDescuentoId },
        cancelacion: { forma: 'reversar' },
        motivo: 'Abono de un trabajador anulado',
      },
    };
  }
}
