import '../../../../core/contratos/cuentas-por-cobrar-compensaciones.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { aplicacionDelAnticipo, delCliente } from './cobros-lineas.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_COMPENSACIONES = 'cuentas-por-cobrar.compensaciones';

type Registrada = EventosDominio['cuentas-por-cobrar.compensacion_registrada'];

/** Lo que se rebaja de Clientes después del día de la compensación (un saldo reabierto), por fecha. */
function posteriores({ porCobrar, fecha }: Registrada): [string, number][] {
  const porFecha = new Map<string, number>();
  for (const linea of porCobrar) {
    if (linea.fecha > fecha) porFecha.set(linea.fecha, (porFecha.get(linea.fecha) ?? 0) + linea.montoCentavos);
  }
  return [...porFecha];
}

/** Debe Proveedores y Haber Clientes; lo que cuenta después pasa mientras tanto por Anticipos, como en un cobro. */
function lineasDelDia(datos: Registrada, despues: number): LineaPlanificada[] {
  const { proveedorId, clienteId, montoCentavos } = datos;
  return [
    { rol: 'proveedores', proveedorId, debe: montoCentavos, haber: 0 },
    { ...delCliente('clientes', clienteId), debe: 0, haber: montoCentavos - despues },
    { ...delCliente('anticipos_de_clientes', clienteId), debe: 0, haber: despues },
  ];
}

function partidasDe(datos: Registrada): PartidaPlanificada[] {
  const origen = { modulo: RECURSO_DE_COMPENSACIONES, documentoId: datos.compensacionId };
  const lasDeDespues = posteriores(datos);
  const despues = lasDeDespues.reduce((suma, [, monto]) => suma + monto, 0);
  const principal = {
    fechaDelHecho: datos.fecha,
    glosa: glosaDe(`Compensación ${datos.numero}: lo que se debe con lo que nos deben`),
    origen,
    lineas: lineasDelDia(datos, despues),
  };
  return [
    principal,
    ...lasDeDespues.map(([fecha, monto]) => ({
      fechaDelHecho: fecha,
      glosa: glosaDe(`Compensación ${datos.numero} aplicada a un cargo posterior`),
      origen,
      lineas: aplicacionDelAnticipo(datos.clienteId, monto),
      accesoria: true,
    })),
  ];
}

export class ReglaDeCompensacionRegistrada implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.compensacion_registrada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const partidas = partidasDe(datosDelEvento<Registrada>(evento));
    return partidas.length === 1 ? { tipo: 'partida', partida: partidas[0]! } : { tipo: 'partidas', partidas };
  }
}

/** Anularla reversa todo lo que hizo, con la fecha de la anulación. */
export class ReglaDeCompensacionAnulada implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.compensacion_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-cobrar.compensacion_anulada']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fechaDeAnulacion,
        origen: { modulo: RECURSO_DE_COMPENSACIONES, documentoId: datos.compensacionId },
        cancelacion: { forma: 'reversar' },
        motivo: 'Compensación anulada en Ventas y cobros',
      },
    };
  }
}
