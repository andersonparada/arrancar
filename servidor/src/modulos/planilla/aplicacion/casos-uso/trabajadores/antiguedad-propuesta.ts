import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  proponerAntiguedad,
  type AntiguedadPropuesta,
  type RelacionAnteriorDeLaCadena,
} from '../../../dominio/antiguedad-de-la-relacion.js';
import type { NaturalezaDeLaLabor } from '../../../dominio/datos-de-puesto.js';
import { esPosibleContratoIndefinido } from '../../../dominio/avisos-de-contrato.js';
import type { RelacionDto } from '../../dto/trabajador.dto.js';
import type { DependenciasDeTrabajadores } from './dependencias-de-trabajadores.js';

/** La relación anterior más reciente de la persona, con lo que la cadena necesita saber de ella (§23.7.4). */
async function anteriorDeLaCadena(
  dependencias: Pick<DependenciasDeTrabajadores, 'consultas' | 'uso'>,
  trabajadorId: string,
): Promise<RelacionAnteriorDeLaCadena | null> {
  const relaciones = await dependencias.consultas.relacionesDe(trabajadorId);
  const terminadas = relaciones.filter(
    (relacion): relacion is RelacionDto & { fechaDeFin: string } => relacion.fechaDeFin !== null,
  );
  const anterior = terminadas.sort((a, b) => b.fechaDeFin.localeCompare(a.fechaDeFin))[0];
  if (anterior === undefined || anterior.causaDeFin === null) return null;
  return {
    antiguedadDesde: anterior.antiguedadDesde,
    fechaDeFin: anterior.fechaDeFin,
    causaDeFin: anterior.causaDeFin,
    naturalezaDelPuesto: anterior.naturalezaDelPuesto,
    posibleContratoIndefinido: esPosibleContratoIndefinido(anterior),
    finiquitoPagado: await dependencias.uso.finiquitoPagadoDe(anterior.id),
  };
}

/**
 * Desde cuándo corre la antigüedad de un reingreso: la hereda de la relación anterior salvo que se cumplan las cuatro
 * condiciones de §23.7.4. Es una propuesta; quien da el alta la puede corregir con motivo.
 */
export async function antiguedadPropuesta(
  dependencias: Pick<DependenciasDeTrabajadores, 'consultas' | 'uso' | 'politica'>,
  operador: Operador,
  datos: { trabajadorId: string; fechaDeInicio: string; naturalezaDelPuesto: NaturalezaDeLaLabor },
): Promise<AntiguedadPropuesta> {
  return proponerAntiguedad(
    { fechaDeInicio: datos.fechaDeInicio, naturalezaDelPuesto: datos.naturalezaDelPuesto },
    {
      anterior: await anteriorDeLaCadena(dependencias, datos.trabajadorId),
      diasDeHuecoQueNoCortan: await dependencias.politica.diasDeHuecoQueNoCortan(operador),
    },
  );
}
