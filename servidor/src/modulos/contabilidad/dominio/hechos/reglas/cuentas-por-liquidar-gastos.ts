import '../../../../core/contratos/cuentas-por-liquidar.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { parContable, type LineaSinMonto } from './ayudas-de-reglas.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_GASTOS_DE_ANTICIPOS = 'cuentas-por-liquidar.gastos';

type DatosDelGasto = EventosDominio['cuentas-por-liquidar.gasto_asignado'];

/**
 * El gasto sin documento va al concepto elegido; sin enlace, o sin concepto, a las pérdidas no deducibles. La «renta del
 * trabajo» de un sin documento no se separa todavía: su concepto decide la cuenta y el contador la reclasifica.
 */
function gastoSinDocumento(datos: DatosDelGasto): LineaSinMonto {
  if (datos.conceptoDeGastoId)
    return {
      rol: 'gasto_por_concepto',
      llave: datos.conceptoDeGastoId,
      alternativa: { rol: 'perdidas_no_deducibles' },
    };
  if (datos.tratamientoSinDocumento === 'renta_del_trabajo')
    throw new HechoIncompleto('cuentas-por-liquidar.gasto_asignado', 'conceptoDeGastoId');
  return { rol: 'perdidas_no_deducibles' };
}

/**
 * Un gasto entró al anticipo (V-2: se reconoce al asignarlo). Un documento del libro ya tiene su gasto y su IVA en
 * `documentos_por_asignar`: esa transitoria baja contra el anticipo. Un gasto sin documento lleva su gasto contra el
 * anticipo. Una nota de crédito (`resta`) lleva las líneas al revés.
 */
export class ReglaDeGastoAsignado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-liquidar.gasto_asignado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<DatosDelGasto>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const esDocumento = datos.clase === 'documento';
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(esDocumento ? 'Documento asignado a un anticipo' : 'Gasto sin documento de un anticipo'),
        origen: { modulo: RECURSO_DE_GASTOS_DE_ANTICIPOS, documentoId: datos.gastoId },
        lineas: parContable(
          esDocumento ? { rol: 'documentos_por_asignar' } : gastoSinDocumento(datos),
          { rol: 'anticipos_por_liquidar' },
          { monto: datos.montoCentavos, invertido: datos.resta },
        ),
      },
    };
  }
}

/**
 * Un gasto salió del anticipo (volvió a la bandeja o se anuló): se deshace su asignación, sin dinero de por medio. Se
 * cancela y, si el mes ya cerró, se reversa sin vetar a Cuentas por liquidar.
 */
export class ReglaDeGastoQuitado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-liquidar.gasto_quitado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-liquidar.gasto_quitado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: RECURSO_DE_GASTOS_DE_ANTICIPOS, documentoId: datos.gastoId },
        cancelacion: { forma: 'cancelar', sinVeto: true },
        motivo: datos.volvioALaBandeja ? 'Documento devuelto a la bandeja' : 'Gasto de anticipo anulado',
      },
    };
  }
}
