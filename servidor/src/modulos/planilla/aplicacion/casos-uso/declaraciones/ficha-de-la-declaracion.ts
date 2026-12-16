import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { AvisoDeDeclaracion } from '../../../dominio/declaraciones/avisos-de-declaracion.js';
import type { DeclaracionDeIgss } from '../../../dominio/declaraciones/datos-de-declaracion.js';
import { proyectarDeclaracion, type DeclaracionDto } from '../../dto/declaracion.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { DependenciasDeDeclaraciones } from './dependencias-de-declaraciones.js';

type Lectura = Pick<DependenciasDeDeclaraciones, 'declaraciones' | 'consultas'>;

/** Cómo se muestra una declaración: con qué montos y con qué avisos más (los de Bancos al pagar). */
export interface OpcionesDeFicha {
  vista: VistaDeMontos;
  avisos?: AvisoDeDeclaracion[];
}

/** La declaración con las altas, las bajas y los avisos de hoy (la anulada no los lleva). */
export async function fichaDeLaDeclaracion(
  dependencias: Pick<DependenciasDeDeclaraciones, 'consultas'>,
  declaracion: DeclaracionDeIgss,
  opciones: OpcionesDeFicha,
): Promise<DeclaracionDto> {
  const resumen = declaracion.estado === 'anulada' ? null : await dependencias.consultas.resumenDelMes(declaracion.mes);
  const ficha = proyectarDeclaracion(declaracion, { vista: opciones.vista, resumen });
  return { ...ficha, avisos: [...ficha.avisos, ...(opciones.avisos ?? [])] };
}

/** Lo mismo, pero buscándola por su id. @throws RecursoNoEncontrado */
export async function fichaDeLaDeclaracionPorId(
  dependencias: Lectura,
  id: string,
  opciones: OpcionesDeFicha,
): Promise<DeclaracionDto> {
  const declaracion = await dependencias.declaraciones.buscar(id);
  if (!declaracion) throw new RecursoNoEncontrado('La declaración');
  return fichaDeLaDeclaracion(dependencias, declaracion, opciones);
}
