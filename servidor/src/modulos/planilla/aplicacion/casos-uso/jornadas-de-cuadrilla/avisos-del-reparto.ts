import type { AvisoDeJornada } from '../../dto/jornada-de-cuadrilla.dto.js';
import type { CondicionDelReparto, RegistradoDeLaPersona } from '../../puertos/puertos-de-reparto.js';
import type { PersonaConFicha } from './personas-del-reparto.js';

export interface DatosDeLosAvisos {
  personas: PersonaConFicha[];
  condiciones: Map<string, CondicionDelReparto>;
  registrado: Map<string, RegistradoDeLaPersona>;
  nombres: Map<string, string>;
  grupoDePagoId: string;
  conceptoDeUnidadesId: string | null;
}

function aviso(
  { nombres }: DatosDeLosAvisos,
  { codigo, mensaje, personas }: { codigo: string; mensaje: string; personas: PersonaConFicha[] },
): AvisoDeJornada[] {
  if (personas.length === 0) return [];
  return [{ codigo, mensaje, personas: personas.map((p) => nombres.get(p.trabajadorId) ?? '') }];
}

/** Quienes son de otro grupo de pago que la cuadrilla: cobran en la planilla del suyo. */
export const deOtroGrupo = ({ personas, condiciones, grupoDePagoId }: Omit<DatosDeLosAvisos, 'registrado'>) =>
  personas.filter((p) => condiciones.get(p.trabajadorId)!.grupoDePagoId !== grupoDePagoId);

const conFalta = ({ personas, registrado }: DatosDeLosAvisos) =>
  personas.filter((p) => registrado.get(p.trabajadorId)?.conAusencia);

/** Quienes ya tenían unidades del mismo concepto ese día. */
function conUnidadesRepetidas({ personas, registrado, conceptoDeUnidadesId }: DatosDeLosAvisos): PersonaConFicha[] {
  if (conceptoDeUnidadesId === null) return [];
  return personas.filter(
    (p) => p.unidades !== null && registrado.get(p.trabajadorId)?.conceptosDeUnidades.includes(conceptoDeUnidadesId),
  );
}

const AVISOS: Array<{ codigo: string; mensaje: string; quienes: (datos: DatosDeLosAvisos) => PersonaConFicha[] }> = [
  {
    codigo: 'asistente_de_otro_grupo',
    mensaje: 'Son de otro grupo de pago: cobrarán en la planilla de su grupo.',
    quienes: deOtroGrupo,
  },
  { codigo: 'asistente_con_ausencia', mensaje: 'Tienen una falta anotada ese día: revísela.', quienes: conFalta },
  {
    codigo: 'unidades_ya_registradas',
    mensaje: 'Ya tienen unidades del mismo concepto ese día: puede ser un pago doble.',
    quienes: conUnidadesRepetidas,
  },
  {
    codigo: 'posible_duplicado',
    mensaje: 'Ya había alguien con el mismo nombre, sexo y municipio: revise que no sea la misma persona.',
    quienes: ({ personas }) => personas.filter((p) => p.posibleDuplicado),
  },
];

/** Lo que conviene revisar de la lista sin detenerla. */
export const avisosDelReparto = (datos: DatosDeLosAvisos): AvisoDeJornada[] =>
  AVISOS.flatMap(({ codigo, mensaje, quienes }) => aviso(datos, { codigo, mensaje, personas: quienes(datos) }));
