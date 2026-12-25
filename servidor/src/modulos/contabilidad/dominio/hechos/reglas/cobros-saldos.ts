import '../../../../core/contratos/cuentas-por-cobrar.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { parContable } from './ayudas-de-reglas.js';
import { aplicacionDelAnticipo, delCliente, ROL_DE_LA_RETENCION } from './cobros-lineas.js';
import { RECURSO_DE_COBROS } from './cobros.js';
import { glosaDe } from './glosas.js';
import { planSinRegla } from './ventas-sin-regla.js';

type Movimiento = EventosDominio['cuentas-por-cobrar.saldo_a_favor_aplicado'];

/** Una partida más del recibo: se deshace con él y no cuenta como su alta. */
const delRecibo = (
  { cobroId, fecha }: { cobroId: string; fecha: string },
  glosa: string,
  lineas: LineaPlanificada[],
): PlanDeHecho => ({
  tipo: 'partida',
  partida: {
    fechaDelHecho: fecha,
    glosa: glosaDe(glosa),
    origen: { modulo: RECURSO_DE_COBROS, documentoId: cobroId },
    lineas,
    soloSiCambiaDeCuenta: true,
    accesoria: true,
  },
});

/** El saldo a favor que se aplica a un cargo pasa de Anticipos a Clientes. */
export class ReglaDeSaldoAplicado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.saldo_a_favor_aplicado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Movimiento>(evento);
    const lineas = aplicacionDelAnticipo(datos.clienteId, datos.montoCentavos);
    return delRecibo(datos, 'Saldo a favor aplicado', lineas);
  }
}

export class ReglaDeSaldoDesaplicado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.saldo_a_favor_desaplicado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Movimiento>(evento);
    const lineas = aplicacionDelAnticipo(datos.clienteId, datos.montoCentavos, true);
    return delRecibo(datos, 'Saldo a favor que se quitó de un cargo', lineas);
  }
}

/** Quitar una retención ya aplicada: el cliente vuelve a deberla. */
export class ReglaDeRetencionDesaplicada implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.retencion_desaplicada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-cobrar.retencion_desaplicada']>(evento);
    if (!datos.impuesto) return planSinRegla(evento, { porQue: 'La retención quitada no dice si es de IVA o de ISR.' });
    const lineas = parContable(
      delCliente('clientes', datos.clienteId),
      { rol: ROL_DE_LA_RETENCION[datos.impuesto] },
      { monto: datos.montoCentavos, invertido: false },
    );
    return delRecibo(datos, 'Retención quitada de un recibo', lineas);
  }
}
