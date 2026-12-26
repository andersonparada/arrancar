import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** Los cuatro primeros impiden calcular; todos, aprobar (PL-DIA §8.5). */
export type PendienteDeDia =
  'sin_precio' | 'sin_jornal' | 'sin_cantidad' | 'sin_labor' | 'sin_atender' | 'sin_calcular';

/** Una cosa de una persona en un día; `llave` identifica lo que falta (un precio sirve a muchas personas). */
export interface PendienteDeUnDia {
  /** Nulo si quien pregunta no ve ese día. */
  diaId: string | null;
  cuadrilla: string;
  fecha: string;
  trabajadorId: string;
  llave: string;
  pendiente: PendienteDeDia;
}

const MAXIMO_EN_LA_LISTA = 50;

const NOMBRES: ReadonlyArray<[PendienteDeDia, string, string]> = [
  ['sin_precio', 'precio', 'precios'],
  ['sin_jornal', 'persona sin jornal', 'personas sin jornal'],
  ['sin_cantidad', 'cantidad', 'cantidades'],
  ['sin_labor', 'persona sin labor', 'personas sin labor'],
];

/** La lista para la pantalla: una fila por día y motivo, con cuántas cosas distintas faltan. */
function listaDe(pendientes: PendienteDeUnDia[]) {
  const filas = new Map<string, { llaves: Set<string>; dato: PendienteDeUnDia }>();
  for (const dato of pendientes) {
    const clave = `${dato.diaId ?? ''}|${dato.cuadrilla}|${dato.fecha}|${dato.pendiente}`;
    const fila = filas.get(clave) ?? { llaves: new Set<string>(), dato };
    fila.llaves.add(dato.llave);
    filas.set(clave, fila);
  }
  const dias = [...filas.values()].slice(0, MAXIMO_EN_LA_LISTA).map(({ llaves, dato }) => {
    const { diaId, cuadrilla, fecha, pendiente } = dato;
    return { diaId, cuadrilla, fecha, pendiente, cuantos: llaves.size };
  });
  return { dias };
}

const cuantasDistintas = (pendientes: PendienteDeUnDia[], tipo: PendienteDeDia) =>
  new Set(pendientes.filter((p) => p.pendiente === tipo).map(({ llave }) => llave)).size;

function loQueFalta(pendientes: PendienteDeUnDia[]): string {
  const partes = NOMBRES.flatMap(([tipo, uno, varios]) => {
    const cuantos = cuantasDistintas(pendientes, tipo);
    return cuantos === 0 ? [] : [{ cuantos, texto: `${cuantos} ${cuantos === 1 ? uno : varios}` }];
  });
  const textos = partes.map(({ texto }) => texto);
  const lista = textos.length < 2 ? textos.join('') : `${textos.slice(0, -1).join(', ')} y ${textos.at(-1)}`;
  return `${partes.length === 1 && partes[0]!.cuantos === 1 ? 'falta' : 'faltan'} ${lista}`;
}

export class DiasPorCompletar extends ReglaDeNegocioInfringida {
  readonly codigo = 'dias_por_completar';

  constructor(accion: 'calcular' | 'aprobar', pendientes: PendienteDeUnDia[]) {
    super(`No se puede ${accion}: ${loQueFalta(pendientes)}.`, listaDe(pendientes));
  }
}

export class RevisionesSinAtender extends ReglaDeNegocioInfringida {
  readonly codigo = 'revisiones_sin_atender';

  constructor(pendientes: PendienteDeUnDia[]) {
    const cuantas = new Set(pendientes.map(({ llave }) => llave)).size;
    super(
      `No se puede aprobar: hay ${cuantas} ${cuantas === 1 ? 'cosa' : 'cosas'} por revisar de días de cuadrilla (asueto, descanso u horas extra).`,
      listaDe(pendientes),
    );
  }
}

export class DiasSinCalcular extends ReglaDeNegocioInfringida {
  readonly codigo = 'dias_sin_calcular';

  constructor(pendientes: PendienteDeUnDia[]) {
    super('Los recibos no dicen lo que hay anotado en los días: vuelva a calcular la planilla.', listaDe(pendientes));
  }
}

/** La labor cambió en qué se trabaja: el cálculo mandó su costo a otro lado. */
export class DestinosSinCalcular extends ReglaDeNegocioInfringida {
  readonly codigo = 'dias_sin_calcular';

  constructor(labores: string[]) {
    const nombres = labores.map((labor) => `«${labor}»`).join(', ');
    const cuales = labores.length === 1 ? `de la labor ${nombres}` : `de las labores ${nombres}`;
    super(`Cambió el destino del costo ${cuales} después de calcular: vuelva a calcular la planilla.`);
  }
}

const DE_REVISION: ReadonlySet<PendienteDeDia> = new Set(['sin_atender', 'sin_calcular']);

/** Calcular exige los datos completos. @throws DiasPorCompletar */
export function exigirDiasCompletos(accion: 'calcular' | 'aprobar', pendientes: PendienteDeUnDia[]): void {
  const faltan = pendientes.filter(({ pendiente }) => !DE_REVISION.has(pendiente));
  if (faltan.length > 0) throw new DiasPorCompletar(accion, faltan);
}

/** Aprobar exige, además, que no quede nada por revisar ni sin calcular. */
export function exigirDiasParaAprobar(pendientes: PendienteDeUnDia[]): void {
  exigirDiasCompletos('aprobar', pendientes);
  const sinAtender = pendientes.filter(({ pendiente }) => pendiente === 'sin_atender');
  if (sinAtender.length > 0) throw new RevisionesSinAtender(sinAtender);
  const sinCalcular = pendientes.filter(({ pendiente }) => pendiente === 'sin_calcular');
  if (sinCalcular.length > 0) throw new DiasSinCalcular(sinCalcular);
}
