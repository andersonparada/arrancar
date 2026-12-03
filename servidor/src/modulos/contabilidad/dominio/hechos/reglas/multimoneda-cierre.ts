import '../../../../core/contratos/multimoneda.contratos.js';
import type { LineaDeCierreCambiario } from '../../../../core/contratos/multimoneda.contratos.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_CIERRES_CAMBIARIOS = 'multimoneda.cierres-cambiarios';

/** El rol del diferencial: realizado o no, ganancia o pérdida. */
function rolDelDiferencial({ realizado, diferencialCentavos }: LineaDeCierreCambiario): RolDeCuenta {
  const ganancia = diferencialCentavos > 0;
  if (realizado) return ganancia ? 'diferencial_realizado_ganancia' : 'diferencial_realizado_perdida';
  return ganancia ? 'diferencial_no_realizado_ganancia' : 'diferencial_no_realizado_perdida';
}

/**
 * Con ganancia, la cuenta ajustada va al Debe (sube un activo o baja un pasivo) y el diferencial al Haber; con pérdida,
 * al revés.
 */
function lineasDeLaPartida(linea: LineaDeCierreCambiario): LineaPlanificada[] {
  const monto = Math.abs(linea.diferencialCentavos);
  const ganancia = linea.diferencialCentavos > 0;
  const ajustada: LineaPlanificada = {
    rol: linea.rol,
    llave: linea.llave,
    cuentaBancariaId: linea.cuentaBancariaId,
    proveedorId: linea.proveedorId,
    debe: ganancia ? monto : 0,
    haber: ganancia ? 0 : monto,
  };
  const diferencial: LineaPlanificada = {
    rol: rolDelDiferencial(linea),
    debe: ganancia ? 0 : monto,
    haber: ganancia ? monto : 0,
  };
  return [ajustada, diferencial];
}

/**
 * Registrar el cierre cambiario del mes: una pareja de líneas por partida monetaria con diferencial, separando lo realizado
 * de lo no realizado, con la fecha del corte. El rol de la cuenta ajustada viene en cada línea del evento.
 */
export class ReglaDeCierreCambiarioRegistrado implements ReglaDeHecho {
  readonly nombres = ['multimoneda.cierre_cambiario_registrado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['multimoneda.cierre_cambiario_registrado']>(evento);
    const lineas = datos.lineas
      .filter(({ diferencialCentavos }) => diferencialCentavos !== 0)
      .flatMap(lineasDeLaPartida);
    if (lineas.length === 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fechaDeCorte };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fechaDeCorte,
        glosa: glosaDe(`Cierre cambiario de ${datos.mes.slice(0, 7)}`),
        origen: { modulo: RECURSO_DE_CIERRES_CAMBIARIOS, documentoId: datos.cierreId },
        lineas,
      },
    };
  }
}

/** Anular el cierre cambiario: con el mes contable cerrado es veto (primero se reabre la contabilidad). */
export class ReglaDeCierreCambiarioAnulado implements ReglaDeHecho {
  readonly nombres = ['multimoneda.cierre_cambiario_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['multimoneda.cierre_cambiario_anulado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: RECURSO_DE_CIERRES_CAMBIARIOS, documentoId: datos.cierreId },
        cancelacion: { forma: 'cancelar', sinVeto: false },
        motivo: `Cierre cambiario de ${datos.mes.slice(0, 7)} anulado en Multimoneda`,
      },
    };
  }
}
