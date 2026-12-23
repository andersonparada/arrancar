import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PropiedadesDeCuadrilla } from '../../../dominio/cuadrillas/datos-de-cuadrilla.js';
import { JornadaEnFechaFutura } from '../../../dominio/cuadrillas/errores-de-jornada.js';
import { cuadrillaConJornada, diaInvalido, diaYaAnotado } from '../../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import type { ConsultaDeLaPantalla } from '../../dto/dia-de-cuadrilla.dto.js';
import type { DiaAnotado } from '../../puertos/puertos-de-dias.js';
import { cuadrillaExistente } from '../cuadrillas/dependencias-de-cuadrillas.js';
import { revisarLocalidad } from '../jornadas-de-cuadrilla/preparar-jornada.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';

export type CuadrillaDelDia = PropiedadesDeCuadrilla & { grupoDePagoId: string };

/** La cuadrilla propia, la fecha y la finca del día. @throws RecursoNoEncontrado, FechaFueraDeLaCuadrilla… */
export async function cuadrillaDelDia(
  dependencias: DependenciasDeDias,
  operador: Operador,
  { cuadrillaId, localidadId, fecha }: ConsultaDeLaPantalla,
): Promise<CuadrillaDelDia> {
  const cuadrilla = await cuadrillaExistente(dependencias.cuadrillas, cuadrillaId);
  cuadrilla.exigirQueAdmitaLaFecha(fecha);
  if (fecha > (await dependencias.reloj.hoy(operador))) throw new JornadaEnFechaFutura();
  const propiedades = cuadrilla.instantanea();
  const { grupoDePagoId, localidadId: base } = propiedades;
  if (propiedades.clase !== 'propia' || grupoDePagoId === null) {
    throw diaInvalido('El día se anota por una cuadrilla propia: la de un contratista va en sus jornadas.');
  }
  if (!base) throw new RecursoNoEncontrado('La localidad');
  await revisarLocalidad(dependencias, operador, { base, pedida: localidadId });
  return { ...propiedades, grupoDePagoId };
}

const HORA = new Intl.DateTimeFormat('es-GT', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Guatemala' });

export const anotacionDe = (dia: DiaAnotado | null) =>
  diaYaAnotado({ quien: dia?.quien ?? null, hora: dia ? HORA.format(dia.anotadoEn) : null });

/** Se dice al abrir y al guardar, no después: el día ya está, o la cuadrilla ya tiene gente como jornada. */
export async function exigirQueSePuedaAnotar(
  { consultas }: DependenciasDeDias,
  { cuadrillaId, localidadId, fecha }: ConsultaDeLaPantalla,
): Promise<void> {
  const anotado = await consultas.anotado(cuadrillaId, localidadId, fecha);
  if (anotado) throw anotacionDe(anotado);
  if (await consultas.hayJornada(cuadrillaId, localidadId, fecha)) throw cuadrillaConJornada();
}
