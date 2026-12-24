import { horasOrdinariasDelDia } from '../../../dominio/reglas-de-novedad.js';
import type * as dto from '../../dto/dia-de-cuadrilla.dto.js';
import type { ConsultasDeDias, PersonaPropuesta } from '../../puertos/puertos-de-dias.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import { vienePresente } from './propuesta-del-dia.js';

interface LeidoDeLaPropuesta {
  nombres: Awaited<ReturnType<ConsultasDeDias['nombres']>>;
  condiciones: Awaited<ReturnType<ConsultasDeDias['condiciones']>>;
  registrado: Awaited<ReturnType<ConsultasDeDias['registrado']>>;
  ausentes: Set<string>;
}

function filaDeLaPantalla(
  persona: PersonaPropuesta,
  { nombres, condiciones, registrado, ausentes }: LeidoDeLaPropuesta,
): dto.PersonaDeLaPantalla {
  const condicion = condiciones.get(persona.trabajadorId)!;
  return {
    trabajadorId: persona.trabajadorId,
    ...nombres.get(persona.trabajadorId)!,
    presente: vienePresente(persona),
    prestado: persona.prestado,
    ...(persona.nuevo ? { nuevo: true as const } : {}),
    conAusencia: ausentes.has(persona.trabajadorId),
    conSueldo: condicion.tipoDePago === 'sueldo',
    yaAnotado: (registrado.get(persona.trabajadorId)?.dias ?? 0) / 10_000,
    horasDeJornada: horasOrdinariasDelDia(condicion.jornada, condicion.horasSemanales) / 100,
  };
}

/** De cada persona, lo que la pantalla muestra, por nombre; a quien ya no está contratado solo se le nombra. */
export async function filasDePersonas(
  { consultas }: DependenciasDeDias,
  propuestas: PersonaPropuesta[],
  fecha: string,
): Promise<Pick<dto.PantallaDelDiaDto, 'personas' | 'omitidas'>> {
  const ids = propuestas.map(({ trabajadorId }) => trabajadorId);
  const nombres = await consultas.nombres(ids);
  const condiciones = await consultas.condiciones(ids, fecha);
  const registrado = await consultas.registrado(ids, fecha);
  const leido = { nombres, condiciones, registrado, ausentes: await consultas.conAusencia(ids, fecha) };
  const conNombre = propuestas
    .filter(({ trabajadorId }) => nombres.has(trabajadorId))
    .sort((a, b) => nombres.get(a.trabajadorId)!.nombre.localeCompare(nombres.get(b.trabajadorId)!.nombre, 'es'));
  const vigentes = conNombre.filter((p) => p.contratado && condiciones.has(p.trabajadorId));
  const omitidas = conNombre.filter((p) => !vigentes.includes(p));
  return {
    omitidas: omitidas.map(({ trabajadorId }) => nombres.get(trabajadorId)!.nombre),
    personas: vigentes.map((persona) => filaDeLaPantalla(persona, leido)),
  };
}
