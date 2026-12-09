import '../../../../core/contratos/bancos-movimientos.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { VersionNoSoportada } from '../errores-de-hechos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { lineaDelBanco } from './bancos-lineas.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_TRANSFERENCIAS_DE_BANCOS = 'bancos.transferencias';

/** Una transferencia entre cuentas propias: lo que sale de la cuenta de origen entra a la de destino, en una sola partida. */
export class ReglaDeTransferenciaRegistrada implements ReglaDeHecho {
  readonly nombres = ['bancos.transferencia_registrada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    if (evento.version !== 1) throw new VersionNoSoportada(evento.nombre, evento.version);
    const datos = datosDelEvento<EventosDominio['bancos.transferencia_registrada']>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const monto = datos.montoCentavos;
    const numero = datos.numero === null ? '' : ` ${datos.numero}`;
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Transferencia${numero} entre cuentas propias`),
        origen: { modulo: RECURSO_DE_TRANSFERENCIAS_DE_BANCOS, documentoId: datos.transferenciaId },
        lineas: [
          lineaDelBanco(datos.destino.cuentaBancariaId, true, monto),
          lineaDelBanco(datos.origen.cuentaBancariaId, false, monto),
        ],
      },
    };
  }
}
