import '../../../../core/contratos/cuentas-por-cobrar-notas-rechazadas.contratos.js';
import '../../../../core/contratos/libro-de-ventas-notas-rechazadas.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { delCliente } from './cobros-lineas.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_NOTAS_RECHAZADAS = 'libro-de-ventas.notas-rechazadas';
export const RECURSO_DE_REBAJAS_VUELTAS_A_COBRAR = 'cuentas-por-cobrar.notas-rechazadas';

type SinEfecto = EventosDominio['libro-de-ventas.nota_rechazada_sin_efecto'];
type VueltaACobrar = EventosDominio['cuentas-por-cobrar.rebaja_rechazada_vuelta_a_cobrar'];

/** Las ventas de cada concepto y el IVA débito vuelven a como estaban antes de la nota. */
function loQueVuelve({ lineas }: SinEfecto): LineaPlanificada[] {
  const porConcepto = new Map<string, number>();
  let iva = 0;
  for (const { conceptoDeIngresoId, baseCentavos, ivaCentavos } of lineas) {
    porConcepto.set(conceptoDeIngresoId, (porConcepto.get(conceptoDeIngresoId) ?? 0) + baseCentavos);
    iva += ivaCentavos;
  }
  return [
    ...[...porConcepto].map(([llave, haber]) => ({ rol: 'ingresos_por_ventas' as const, llave, debe: 0, haber })),
    { rol: 'iva_debito_fiscal' as const, debe: 0, haber: iva },
  ];
}

/**
 * La nota de crédito que la SAT rechazó deja de rebajar la venta y el IVA; el cliente no cambia, así que su monto queda
 * en «Devoluciones por regularizar» hasta que se decida.
 */
export class ReglaDeNotaRechazadaSinEfecto implements ReglaDeHecho {
  readonly nombres = ['libro-de-ventas.nota_rechazada_sin_efecto'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<SinEfecto>(evento);
    const porRegularizar = { rol: 'devoluciones_por_regularizar' as const, debe: datos.totalCentavos, haber: 0 };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fechaEmision,
        glosa: glosaDe('Nota rechazada por la SAT, por regularizar'),
        origen: { modulo: RECURSO_DE_NOTAS_RECHAZADAS, documentoId: datos.documentoId },
        lineas: [porRegularizar, ...loQueVuelve(datos)],
      },
    };
  }
}

/** El descuento sin documento se vuelve a cobrar: el cliente debe y lo por regularizar se salda. */
export class ReglaDeRebajaVueltaACobrar implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.rebaja_rechazada_vuelta_a_cobrar'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const { fecha, notaRechazadaId, clienteId, totalCentavos } = datosDelEvento<VueltaACobrar>(evento);
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: fecha,
        glosa: glosaDe('Descuento rechazado por la SAT que se vuelve a cobrar'),
        origen: { modulo: RECURSO_DE_REBAJAS_VUELTAS_A_COBRAR, documentoId: notaRechazadaId },
        lineas: [
          { ...delCliente('clientes', clienteId), debe: totalCentavos, haber: 0 },
          { rol: 'devoluciones_por_regularizar', debe: 0, haber: totalCentavos },
        ],
      },
    };
  }
}
