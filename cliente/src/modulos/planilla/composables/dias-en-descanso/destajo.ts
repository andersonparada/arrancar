import type {
  ArregloDeDiasEnDescanso,
  FechaConHorasSinProducir,
  FechaConUnidadesSinSeparar,
  PersonaConUnidades,
} from '../../servicios/revision.api';

/** Lo que se escribe para resolver lo trabajado a destajo en asueto, medio asueto o descanso. */
export const MOTIVO_DEL_REPARTO = 'Reparto por horas: no se separó lo de la tarde';
export const MOTIVO_DE_LA_TARDE = 'Unidades de la tarde separadas en la oficina.';
export const MOTIVO_DE_LO_PRODUCIDO = 'Se anotó lo producido a destajo.';

const CANTIDAD = /^\d{1,8}(\.\d{1,2})?$/;
const centesimas = (texto: string): number => Math.round(Number(texto) * 100);
const escrita = (valor: number): string => String(valor / 100);

/**
 * Las unidades de la tarde en proporción a las horas: tarde / (media jornada de la mañana + tarde). Lo que no se parte se
 * redondea a favor de la tarde.
 */
export function propuestaDeLaTarde(unidades: string, horasDeLaTarde: string, jornada: string): string {
  const total = centesimas(unidades);
  const tarde = centesimas(horasDeLaTarde);
  if (!(tarde > 0)) return '0';
  const paso = total % 100 === 0 ? 100 : 1;
  const reparto = (total * tarde) / (centesimas(jornada) / 2 + tarde);
  return escrita(Math.min(total, Math.ceil(reparto / paso) * paso));
}

export interface TardeDeUnaPersona {
  elegida: boolean;
  horas: string;
  cantidad: string;
}

export interface EdicionDeReparto {
  personas: Record<string, TardeDeUnaPersona>;
  motivo: string;
}

/** Solo las unidades anotadas a mano y de un concepto se reparten desde la planilla. */
export const sePuedeRepartir = ({ unidades, seCorrigeEn }: PersonaConUnidades): boolean =>
  unidades !== null && seCorrigeEn === null;

/** Todos marcados; con propuesta, la cantidad y el motivo ya escritos. */
export function edicionDeReparto({ personas }: FechaConUnidadesSinSeparar, proponer: boolean): EdicionDeReparto {
  const tardeDe = (persona: PersonaConUnidades): TardeDeUnaPersona => {
    const horas = escrita(centesimas(persona.jornada) / 2);
    // Con horas ya recargadas no se propone nada: hay que confirmar cuántas unidades ya están en ellas.
    const proponible = proponer && !persona.yaConRecargo && persona.unidades !== null;
    const cantidad = proponible ? propuestaDeLaTarde(persona.unidades!, horas, persona.jornada) : '';
    return { elegida: true, horas, cantidad };
  };
  return {
    personas: Object.fromEntries(personas.map((persona) => [persona.trabajadorId, tardeDe(persona)])),
    motivo: proponer && !personas.every((p) => p.yaConRecargo) ? MOTIVO_DEL_REPARTO : MOTIVO_DE_LA_TARDE,
  };
}

const marcadas = ({ personas }: FechaConUnidadesSinSeparar, edicion: EdicionDeReparto): PersonaConUnidades[] =>
  personas.filter(({ trabajadorId }) => edicion.personas[trabajadorId]?.elegida);

export const aRepartir = (fecha: FechaConUnidadesSinSeparar, edicion: EdicionDeReparto) =>
  marcadas(fecha, edicion).filter(sePuedeRepartir);

export const sinTarde = marcadas;

/** No se quitan más unidades que las del día ni que las que dicen las horas con recargo. */
function problemaDeMas({ unidades, yaConRecargo }: PersonaConUnidades, cantidad: string): string | null {
  if (centesimas(cantidad) > centesimas(unidades ?? '0')) return `No pueden pasar de ${unidades}.`;
  const contadas = yaConRecargo?.contadas;
  if (contadas === undefined || centesimas(cantidad) <= centesimas(contadas)) return null;
  return `Las horas con recargo dicen ${Number(contadas)}: no puede quitar más.`;
}

/** Qué le falta a la tarde de una persona; nulo si está bien. */
export function problemaDeLaTarde(persona: PersonaConUnidades, { cantidad, horas }: TardeDeUnaPersona): string | null {
  if (!CANTIDAD.test(cantidad.trim())) {
    return persona.yaConRecargo
      ? 'Escriba cuántas ya están en las horas con recargo (0 si todas son de la mañana).'
      : 'Escriba cuántas fueron de la tarde (0 si no trabajó).';
  }
  const deMas = problemaDeMas(persona, cantidad);
  if (deMas) return deMas;
  const sinHoras = !persona.yaConRecargo && centesimas(cantidad) > 0 && !(centesimas(horas) > 0);
  return sinHoras ? 'Escriba las horas trabajadas en la tarde.' : null;
}

/** Se quitan menos de las que dicen las horas con recargo: se puede, confirmándolo. */
const deMenos = ({ yaConRecargo }: PersonaConUnidades, cantidad: string): boolean =>
  centesimas(cantidad) < centesimas(yaConRecargo?.contadas ?? '0');

const avisoDeMenos = (persona: PersonaConUnidades): string =>
  `Ojo: las horas con recargo de ${persona.nombre} dicen ${Number(persona.yaConRecargo!.contadas)}; parte podría ` +
  'pagarse dos veces.';

/** Lo que hay que confirmar antes de decir que todo fue de la mañana; nulo si no hay nada. */
export function avisoSinTarde(fecha: FechaConUnidadesSinSeparar, edicion: EdicionDeReparto): string | null {
  const avisos = sinTarde(fecha, edicion)
    .filter((persona) => deMenos(persona, '0'))
    .map(avisoDeMenos);
  return avisos.length > 0 ? avisos.join(' ') : null;
}

const esEstimado = (persona: PersonaConUnidades, { horas, cantidad }: TardeDeUnaPersona): boolean =>
  !persona.yaConRecargo &&
  centesimas(cantidad) === centesimas(propuestaDeLaTarde(persona.unidades ?? '0', horas, persona.jornada));

interface PedidoDeReparto {
  fecha: FechaConUnidadesSinSeparar;
  edicion: EdicionDeReparto;
  proponer: boolean;
}

export function arregloDeReparto({ fecha, edicion, proponer }: PedidoDeReparto): ArregloDeDiasEnDescanso {
  const personas = aRepartir(fecha, edicion);
  const tardeDe = ({ trabajadorId }: PersonaConUnidades) => edicion.personas[trabajadorId]!;
  return {
    accion: 'repartir_la_tarde',
    fecha: fecha.fecha,
    motivo: edicion.motivo.trim() || MOTIVO_DE_LA_TARDE,
    estimado: proponer && personas.some((persona) => esEstimado(persona, tardeDe(persona))),
    personas: personas.map((persona) => ({
      trabajadorId: persona.trabajadorId,
      horas: persona.yaConRecargo ? null : tardeDe(persona).horas.trim() || null,
      cantidad: tardeDe(persona).cantidad.trim(),
      ...(deMenos(persona, tardeDe(persona).cantidad) && { confirmaDeMenos: true }),
    })),
  };
}

/** Con horas ya recargadas, sí trabajó en la tarde: lo que se confirma es que las unidades son de la mañana. */
export const textoSinTarde = ({ personas }: FechaConUnidadesSinSeparar): string =>
  personas.some((p) => p.yaConRecargo) ? 'Todas fueron de la mañana' : 'No trabajó en la tarde';

export const arregloSinTarde = (
  fecha: FechaConUnidadesSinSeparar,
  edicion: EdicionDeReparto,
): ArregloDeDiasEnDescanso => ({
  accion: 'repartir_la_tarde',
  fecha: fecha.fecha,
  motivo: `${textoSinTarde(fecha)}.`,
  personas: sinTarde(fecha, edicion).map((persona) => ({
    trabajadorId: persona.trabajadorId,
    horas: null,
    cantidad: '0',
    ...(deMenos(persona, '0') && { confirmaDeMenos: true }),
  })),
});

/** Lo que se va a anotar, para confirmarlo de una vez. */
export function resumenDelReparto(fecha: FechaConUnidadesSinSeparar, edicion: EdicionDeReparto): string {
  const lineas = aRepartir(fecha, edicion).map((persona) => {
    const { cantidad, horas } = edicion.personas[persona.trabajadorId]!;
    const manana = escrita(centesimas(persona.unidades!) - centesimas(cantidad));
    if (persona.yaConRecargo) {
      const quitadas = `${persona.nombre}: se quitan ${cantidad}, que ya están en las horas con recargo, y quedan ${manana} en la mañana.`;
      return deMenos(persona, cantidad) ? `${quitadas} ${avisoDeMenos(persona)}` : quitadas;
    }
    if (centesimas(cantidad) === 0) return `${persona.nombre}: ${manana} en la mañana, nada en la tarde.`;
    return `${persona.nombre}: ${cantidad} en la tarde (${horas} h) con 50 % más y ${manana} en la mañana.`;
  });
  return lineas.join(' ');
}

export interface EdicionDeHoras {
  elegidas: string[];
  modo: 'producido' | 'otra';
  conceptoId: string;
  cantidades: Record<string, string>;
  tarifas: Record<string, string>;
  por: 'hora' | 'dia';
  motivo: string;
}

export const edicionDeHoras = ({ personas }: FechaConHorasSinProducir, conceptoId = ''): EdicionDeHoras => ({
  elegidas: personas.map(({ trabajadorId }) => trabajadorId),
  modo: 'producido',
  conceptoId,
  cantidades: {},
  tarifas: {},
  por: 'dia',
  motivo: '',
});

const valorDe = (edicion: EdicionDeHoras, trabajadorId: string): string =>
  (edicion.modo === 'producido' ? edicion.cantidades : edicion.tarifas)[trabajadorId]?.trim() ?? '';

const esPositivo = (texto: string): boolean => CANTIDAD.test(texto) && Number(texto) > 0;

/** Lo primero que impide guardar; nulo si se puede. */
export function problemaDeLasHoras(edicion: EdicionDeHoras): string | null {
  if (edicion.elegidas.length === 0) return 'Marque al menos una persona.';
  const producido = edicion.modo === 'producido';
  if (producido && !edicion.conceptoId) return 'Elija el concepto por unidad.';
  if (!edicion.elegidas.every((id) => esPositivo(valorDe(edicion, id)))) {
    return producido ? 'Escriba lo que produjo cada persona marcada.' : 'Escriba la tarifa de cada persona marcada.';
  }
  return !producido && !edicion.motivo.trim() ? 'Escriba qué otra labor hizo (queda en la auditoría).' : null;
}

export function arregloDeHoras(fecha: FechaConHorasSinProducir, edicion: EdicionDeHoras): ArregloDeDiasEnDescanso {
  const producido = edicion.modo === 'producido';
  return {
    accion: producido ? 'anotar_lo_producido' : 'otra_labor',
    fecha: fecha.fecha,
    motivo: edicion.motivo.trim() || MOTIVO_DE_LO_PRODUCIDO,
    ...(producido && { conceptoId: edicion.conceptoId }),
    personas: edicion.elegidas.map((trabajadorId) => ({
      trabajadorId,
      horas: null,
      ...(producido
        ? { cantidad: valorDe(edicion, trabajadorId) }
        : { tarifa: valorDe(edicion, trabajadorId), por: edicion.por }),
    })),
  };
}
