import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { exigirFecha } from '../../../dominio/datos-de-ciclo.js';
import {
  CicloConCosechas,
  CicloNoDivisible,
  DivisionAnteriorAlCosto,
  DivisionInvalida,
} from '../../../dominio/errores-de-divisiones.js';
import { dividirParcelas, type ParcelasDeLaDivision } from '../../../dominio/parcelas-de-division.js';
import { trasladarCostos, type TrasladoDeRubro } from '../../../dominio/traslado-de-costos.js';
import type { SolicitudDeSuperficie } from '../../dto/ciclo.dto.js';
import { parcelasConvertidas } from '../ciclos/dependencias-de-ciclos.js';
import type { DependenciasDeDivisiones } from './dependencias-de-divisiones.js';

/** Lo que se decide antes de tocar nada: cómo quedan las parcelas y cuánto costo pasa, rubro por rubro. */
export interface PlanDeDivision {
  parcelas: ParcelasDeLaDivision;
  renglones: TrasladoDeRubro[];
}

/** Solo se divide un ciclo anual que está en curso. */
export function exigirDivisible(ciclo: Ciclo): void {
  if (ciclo.clase !== 'anual' || ciclo.instantanea().estado !== 'en_curso') throw new CicloNoDivisible();
}

/**
 * Las reglas del origen: sin cosechas vigentes y con una fecha que no es anterior a su último costo.
 * @throws CicloConCosechas o DivisionAnteriorAlCosto si no se cumplen.
 */
async function exigirOrigenListo(
  { costos, reloj }: Pick<DependenciasDeDivisiones, 'costos' | 'reloj'>,
  entrada: { cicloId: string; fecha: string },
  operador: Operador,
): Promise<void> {
  exigirFecha(entrada.fecha, 'Fecha de la división');
  if (entrada.fecha > (await reloj.hoy(operador)))
    throw new DivisionInvalida('La fecha de la división no puede ser futura.');
  if (await costos.hayCosechas(entrada.cicloId)) throw new CicloConCosechas();
  const ultima = await costos.ultimaFecha(entrada.cicloId);
  if (ultima !== null && entrada.fecha < ultima) throw new DivisionAnteriorAlCosto();
}

/**
 * Arma el plan de la división: reparte las parcelas y pasa el costo acumulado de cada rubro en proporción a los m²
 * que se trasladan (`diseno-cultivos.md` §22.3).
 * @throws CicloConCosechas, DivisionAnteriorAlCosto o DivisionInvalida (también si la fecha es futura) si no se puede dividir así.
 */
export async function planearDivision(
  dependencias: Pick<DependenciasDeDivisiones, 'conversor' | 'costos' | 'reloj'>,
  operador: Operador,
  entrada: { origen: Ciclo; fecha: string; parcelas: SolicitudDeSuperficie[] },
): Promise<PlanDeDivision> {
  const { origen, fecha } = entrada;
  const cicloId = origen.id.valor;
  await exigirOrigenListo(dependencias, { cicloId, fecha }, operador);
  const pedidas = await parcelasConvertidas(dependencias.conversor, operador, {
    parcelas: entrada.parcelas,
    esAsociado: false,
  });
  const parcelas = dividirParcelas(origen.instantanea().parcelas, pedidas);
  const costos = await dependencias.costos.acumuladoPorRubro(cicloId);
  const { trasladadaCentesimas, delOrigenCentesimas } = parcelas;
  return { parcelas, renglones: trasladarCostos(costos, { trasladadaCentesimas, delOrigenCentesimas }) };
}
