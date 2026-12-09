import '../../../../core/contratos/caja-chica.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { formaSegunBancos, lineaDeBanco, parContable } from './ayudas-de-reglas.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_REPOSICIONES = 'caja-chica.reposiciones';
export const RECURSO_DE_ARQUEOS = 'caja-chica.arqueos';

/** Reponer el fondo devuelve el efectivo: Caja chica sube y el banco baja (el gasto ya se reconoció al asignar). */
export class ReglaDeReposicionRegistrada implements ReglaDeHecho {
  readonly nombres = ['caja-chica.reposicion_registrada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['caja-chica.reposicion_registrada']>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const monto = datos.montoCentavos;
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Reposición ${datos.numero} del fondo de caja chica`),
        origen: { modulo: RECURSO_DE_REPOSICIONES, documentoId: datos.reposicionId },
        lineas: [
          { rol: 'caja_chica', llave: datos.fondoId, debe: monto, haber: 0 },
          lineaDeBanco(datos.cuentaBancariaId, { haber: monto }),
        ],
      },
    };
  }
}

/** Anular una reposición: sin inverso en Bancos se cancela (o veto si cerró); con inverso, se reversa. */
export class ReglaDeReposicionAnulada implements ReglaDeHecho {
  readonly nombres = ['caja-chica.reposicion_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['caja-chica.reposicion_anulada']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fechaDeAnulacion,
        origen: { modulo: RECURSO_DE_REPOSICIONES, documentoId: datos.reposicionId },
        cancelacion: formaSegunBancos(datos.anulacionEnBancos),
        motivo: `Reposición ${datos.numero} de caja chica anulada`,
      },
    };
  }
}

/**
 * Un arqueo con diferencia. Faltante: pérdida no deducible o cuenta por cobrar al custodio, según el destino que se
 * eligió, contra Caja chica. Sobrante: Caja chica contra otros ingresos. Sin diferencia no hay partida.
 */
export class ReglaDeArqueoRegistrado implements ReglaDeHecho {
  readonly nombres = ['caja-chica.arqueo_registrado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['caja-chica.arqueo_registrado']>(evento);
    if (datos.diferenciaCentavos === 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const sobrante = datos.diferenciaCentavos > 0;
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Arqueo ${datos.numero} de caja chica: ${sobrante ? 'sobrante' : 'faltante'}`),
        origen: { modulo: RECURSO_DE_ARQUEOS, documentoId: datos.arqueoId },
        lineas: parContable(
          { rol: 'caja_chica', llave: datos.fondoId },
          { rol: sobrante ? 'otros_ingresos' : rolDelFaltante(datos.destinoDelFaltante) },
          { monto: Math.abs(datos.diferenciaCentavos), invertido: !sobrante },
        ),
      },
    };
  }
}

function rolDelFaltante(
  destino: 'perdida' | 'cobrar_al_custodio' | null,
): 'perdidas_no_deducibles' | 'cuentas_por_cobrar_a_empleados' {
  if (destino === null) throw new HechoIncompleto('caja-chica.arqueo_registrado', 'destinoDelFaltante');
  return destino === 'perdida' ? 'perdidas_no_deducibles' : 'cuentas_por_cobrar_a_empleados';
}

/** Anular un arqueo deshace su faltante o sobrante: se cancela y, si el mes cerró, se reversa sin vetar a Caja chica. */
export class ReglaDeArqueoAnulado implements ReglaDeHecho {
  readonly nombres = ['caja-chica.arqueo_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['caja-chica.arqueo_anulado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fechaDeAnulacion,
        origen: { modulo: RECURSO_DE_ARQUEOS, documentoId: datos.arqueoId },
        cancelacion: { forma: 'cancelar', sinVeto: true },
        motivo: `Arqueo ${datos.numero} de caja chica anulado`,
      },
    };
  }
}
