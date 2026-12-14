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
 * La fecha de la división: no es futura (hora de Guatemala) ni anterior a la siembra del origen ni al inicio de la
 * empresa en el sistema.
 * @throws DivisionInvalida si no se cumple.
 */
async function exigirFechaValida(
  { reloj, fechaDeInicio }: Pick<DependenciasDeDivisiones, 'reloj' | 'fechaDeInicio'>,
  entrada: { origen: Ciclo; fecha: string },
  operador: Operador,
): Promise<void> {
  const { origen, fecha } = entrada;
  exigirFecha(fecha, 'Fecha de la división');
  if (fecha > (await reloj.hoy(operador))) throw new DivisionInvalida('La fecha de la división no puede ser futura.');
  const { fechaDeSiembra, fechaDeSiembraPlaneada } = origen.instantanea();
  const siembra = fechaDeSiembra ?? fechaDeSiembraPlaneada;
  if (siembra !== null && fecha < siembra)
    throw new DivisionInvalida(`La fecha de la división no puede ser anterior a la siembra del ciclo (${siembra}).`);
  const inicio = await fechaDeInicio.obtener(operador);
  if (inicio !== null && fecha < inicio)
    throw new DivisionInvalida(`La fecha de la división no puede ser anterior al inicio de la empresa (${inicio}).`);
}

/**
 * Las reglas del origen: fecha válida, sin cosechas vigentes y sin ser anterior a su último costo.
 * @throws CicloConCosechas, DivisionAnteriorAlCosto o DivisionInvalida si no se cumplen.
 */
async function exigirOrigenListo(
  dependencias: Pick<DependenciasDeDivisiones, 'costos' | 'reloj' | 'fechaDeInicio'>,
  entrada: { origen: Ciclo; fecha: string },
  operador: Operador,
): Promise<void> {
  await exigirFechaValida(dependencias, entrada, operador);
  const cicloId = entrada.origen.id.valor;
  if (await dependencias.costos.hayCosechas(cicloId)) throw new CicloConCosechas();
  const ultima = await dependencias.costos.ultimaFecha(cicloId);
  if (ultima !== null && entrada.fecha < ultima) throw new DivisionAnteriorAlCosto();
}

/**
 * Arma el plan de la división: reparte las parcelas y pasa el costo acumulado de cada rubro en proporción a los m²
 * que se trasladan (`diseno-cultivos.md` §22.3).
 * @throws CicloConCosechas, DivisionAnteriorAlCosto o DivisionInvalida (también si la fecha es futura) si no se puede dividir así.
 */
export async function planearDivision(
  dependencias: Pick<DependenciasDeDivisiones, 'conversor' | 'costos' | 'reloj' | 'fechaDeInicio'>,
  operador: Operador,
  entrada: { origen: Ciclo; fecha: string; parcelas: SolicitudDeSuperficie[] },
): Promise<PlanDeDivision> {
  const { origen, fecha } = entrada;
  const cicloId = origen.id.valor;
  await exigirOrigenListo(dependencias, { origen, fecha }, operador);
  const pedidas = await parcelasConvertidas(dependencias.conversor, operador, {
    parcelas: entrada.parcelas,
    esAsociado: false,
  });
  const parcelas = dividirParcelas(origen.instantanea().parcelas, pedidas);
  const costos = await dependencias.costos.acumuladoPorRubro(cicloId);
  const { trasladadaCentesimas, delOrigenCentesimas } = parcelas;
  return { parcelas, renglones: trasladarCostos(costos, { trasladadaCentesimas, delOrigenCentesimas }) };
}
