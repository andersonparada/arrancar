import '../../../../core/contratos/activos-fijos.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { cargosDeDepreciacionDelMes } from '../costo-dependiente.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type OrigenDePartida,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import { uuidDeterminista } from './identificador-de-origen.js';

export const RECURSO_DE_CIERRES_DE_DEPRECIACION = 'activos-fijos.cierres';

type CuotaDelCierre = EventosDominio['activos-fijos.depreciacion_cerrada']['cuotas'][number];

/** El cierre de un mes no tiene id propio: su origen es un uuid calculado de la empresa y el mes. */
export function origenDelCierre(empresaId: string, periodo: string): OrigenDePartida {
  return {
    modulo: RECURSO_DE_CIERRES_DE_DEPRECIACION,
    documentoId: uuidDeterminista(`${RECURSO_DE_CIERRES_DE_DEPRECIACION}:${empresaId}:${periodo}`),
  };
}

/** El último día del mes del período (`aaaa-mm-01`): la fecha de la depreciación. */
function ultimoDiaDelMes(periodo: string): string {
  const [anio, mes] = periodo.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(anio, mes, 0)).toISOString().slice(0, 10);
}

/** Las cuotas contables por clase y ubicación: es lo que se contabiliza (el libro fiscal solo sirve para la conciliación). */
function cuotasPorClaseYUbicacion(cuotas: readonly CuotaDelCierre[]): Map<string, CuotaDelCierre & { suma: number }> {
  const agrupadas = new Map<string, CuotaDelCierre & { suma: number }>();
  for (const cuota of cuotas.filter(({ libro, montoCentavos }) => libro === 'contable' && montoCentavos > 0)) {
    const clave = `${cuota.claseId}|${cuota.localidadId ?? ''}|${cuota.departamentoId ?? ''}`;
    const previa = agrupadas.get(clave);
    agrupadas.set(clave, { ...cuota, suma: (previa?.suma ?? 0) + cuota.montoCentavos });
  }
  return agrupadas;
}

/**
 * Cerrar un mes de depreciación: por cada clase (y localidad y departamento del activo), gasto de depreciación contra
 * depreciación acumulada, con la fecha del último día del mes. Solo el libro contable lleva partida.
 */
export class ReglaDeDepreciacionCerrada implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.depreciacion_cerrada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['activos-fijos.depreciacion_cerrada']>(evento);
    const fecha = ultimoDiaDelMes(datos.periodo);
    const lineas: LineaPlanificada[] = [];
    for (const { claseId, localidadId, departamentoId, suma } of cuotasPorClaseYUbicacion(datos.cuotas).values())
      lineas.push(
        { rol: 'gasto_de_depreciacion', llave: claseId, debe: suma, haber: 0, localidadId, departamentoId },
        { rol: 'depreciacion_acumulada', llave: claseId, debe: 0, haber: suma },
      );
    if (lineas.length === 0) return { tipo: 'sin_partida', fechaDelHecho: fecha };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: fecha,
        glosa: glosaDe(`Depreciación de activos fijos de ${datos.periodo.slice(0, 7)}`),
        origen: origenDelCierre(datos.empresaId, datos.periodo),
        lineas,
      },
    };
  }
}

/**
 * Reabrir un mes de depreciación: su partida se cancela. Con el mes contable cerrado es veto (no se reabre la
 * depreciación sin reabrir antes la contabilidad), así que no hace falta otro aviso previo (§4.6).
 */
export class ReglaDeDepreciacionReabierta implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.depreciacion_reabierta'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['activos-fijos.depreciacion_reabierta']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: ultimoDiaDelMes(datos.periodo),
        origen: origenDelCierre(datos.empresaId, datos.periodo),
        cancelacion: { forma: 'cancelar', sinVeto: false },
        motivo: `Depreciación de ${datos.periodo.slice(0, 7)} reabierta en Activos fijos`,
        costoDependiente: cargosDeDepreciacionDelMes(datos.periodo),
      },
    };
  }
}
