import '../../../../core/contratos/cuentas-por-liquidar.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { formaSegunBancos, lineaDeBanco } from './ayudas-de-reglas.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_ANTICIPOS = 'cuentas-por-liquidar.anticipos';

/** Entregar un anticipo: el dinero sale del banco y sigue siendo de la empresa, por cobrar al beneficiario. */
export class ReglaDeAnticipoEntregado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-liquidar.anticipo_entregado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-liquidar.anticipo_entregado']>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const monto = datos.montoCentavos;
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Anticipo ${datos.numero} a ${datos.beneficiario}`),
        origen: { modulo: RECURSO_DE_ANTICIPOS, documentoId: datos.anticipoId },
        lineas: [
          { rol: 'anticipos_por_liquidar', debe: monto, haber: 0 },
          lineaDeBanco(datos.cuentaBancariaId, { haber: monto }),
        ],
      },
    };
  }
}

/** Anular un anticipo sin gastos: sin inverso en Bancos se cancela (o veto si cerró); con inverso, se reversa. */
export class ReglaDeAnticipoAnulado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-liquidar.anticipo_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-liquidar.anticipo_anulado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: RECURSO_DE_ANTICIPOS, documentoId: datos.anticipoId },
        cancelacion: formaSegunBancos(datos.anulacionEnBancos),
        motivo: `Anticipo ${datos.numero} anulado en Cuentas por liquidar`,
      },
    };
  }
}
