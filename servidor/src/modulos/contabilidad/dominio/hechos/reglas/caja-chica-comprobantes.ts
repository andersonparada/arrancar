import '../../../../core/contratos/caja-chica.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { parContable, type LineaSinMonto } from './ayudas-de-reglas.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_COMPROBANTES = 'caja-chica.comprobantes';

type DatosDelComprobante = EventosDominio['caja-chica.comprobante_asignado'];

/** El gasto de un vale (sin factura) va al concepto que se eligió; sin enlace, o sin concepto, a las pérdidas no deducibles. */
function gastoDelVale({ conceptoDeGastoId }: DatosDelComprobante): LineaSinMonto {
  if (!conceptoDeGastoId) return { rol: 'perdidas_no_deducibles' };
  return { rol: 'gasto_por_concepto', llave: conceptoDeGastoId, alternativa: { rol: 'perdidas_no_deducibles' } };
}

/**
 * Un comprobante entró al fondo (V-2: el gasto se reconoce al asignarlo, no al reponer). Un documento del libro ya tiene
 * su gasto y su IVA en `documentos_por_asignar`: aquí esa transitoria baja contra el efectivo del fondo. Un vale de gasto
 * (sin factura) lleva su gasto contra el efectivo. Lo que resta (nota de crédito) lleva las líneas al revés.
 */
export class ReglaDeComprobanteAsignado implements ReglaDeHecho {
  readonly nombres = ['caja-chica.comprobante_asignado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<DatosDelComprobante>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const esDocumento = datos.clase === 'documento';
    if (!esDocumento && datos.resta)
      throw new HechoIncompleto('caja-chica.comprobante_asignado', 'un vale de gasto no puede restar');
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(esDocumento ? 'Documento asignado a un fondo de caja chica' : 'Vale de gasto de caja chica'),
        origen: { modulo: RECURSO_DE_COMPROBANTES, documentoId: datos.comprobanteId },
        lineas: parContable(
          esDocumento ? { rol: 'documentos_por_asignar' } : gastoDelVale(datos),
          { rol: 'caja_chica', llave: datos.fondoId },
          { monto: datos.montoCentavos, invertido: datos.resta },
        ),
      },
    };
  }
}

/**
 * Un comprobante salió del fondo (volvió a la bandeja o se anuló): se deshace su asignación. Es una corrección interna,
 * sin dinero de por medio: se cancela y, si el mes ya cerró, se reversa sin vetar a Caja chica.
 */
export class ReglaDeComprobanteQuitado implements ReglaDeHecho {
  readonly nombres = ['caja-chica.comprobante_quitado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['caja-chica.comprobante_quitado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: RECURSO_DE_COMPROBANTES, documentoId: datos.comprobanteId },
        cancelacion: { forma: 'cancelar', sinVeto: true },
        motivo: datos.motivo === 'anulado' ? 'Comprobante de caja chica anulado' : 'Comprobante devuelto a la bandeja',
      },
    };
  }
}
