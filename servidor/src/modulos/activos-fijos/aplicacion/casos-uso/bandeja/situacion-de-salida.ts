import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SituacionDeLaSalida } from '../../../dominio/clasificacion-de-salida.js';
import { ConceptoDeGastoNoValido } from '../../../dominio/errores-de-salida.js';
import type { LineaCapitalizable } from '../../../dominio/linea-capitalizable.js';
import type { ConceptosDeGasto } from '../../puertos/conceptos-de-gasto.js';
import type { DependenciasDeCostos } from '../costos/dependencias-de-costos.js';

export type LectoresDeLaSituacion = Pick<DependenciasDeCostos, 'cargaInicial' | 'inicioContable'>;

/** Cómo está la línea frente a la puente: si está en ella, si es anterior a la empresa y si alguien la contabiliza. */
export async function situacionDe(
  { cargaInicial, inicioContable }: LectoresDeLaSituacion,
  operador: Operador,
  linea: LineaCapitalizable,
): Promise<SituacionDeLaSalida> {
  const { fechaDeInicio } = await cargaInicial.obtener(operador);
  const inicio = await inicioContable.obtener(operador);
  return {
    enPuente: linea.esActivoFijo,
    fechaEmision: linea.fechaEmision,
    fechaDeInicioDeLaEmpresa: fechaDeInicio,
    contabilidadActiva: inicio !== null,
  };
}

/**
 * El nombre del concepto elegido, si es de los que se ofrecen.
 * @throws ConceptoDeGastoNoValido si no lo es.
 */
export async function exigirConceptoOfrecido(conceptos: ConceptosDeGasto, conceptoId: string): Promise<string> {
  const ofrecidos = await conceptos.ofrecidos();
  const elegido = ofrecidos.find((concepto) => concepto.id === conceptoId);
  if (!elegido) throw new ConceptoDeGastoNoValido(ofrecidos.length === 0);
  return elegido.nombre;
}
