import { sumarDias } from '../periodos-de-planilla.js';
import { estaEnElRango, inicioDeLaSemana } from './calendario-de-calculo.js';
import type { ContextoDeCalculo } from './contexto.js';
import { diasLaboradosDeJornalero } from './dias-por-fecha.js';
import type { TramoDeCalculo } from './entrada.js';
import { aEntero, aTexto, entre, fraccion, por, type Fraccion } from './fraccion.js';
import { lineaDe, sinLineas, sumarDiasAlTramo, type LineasConDias } from './lineas.js';
import { devengadoDeLaSemana, pagaAsueto } from './septimo.js';
import { salarioDiario } from './tarifas.js';
import { CuentaDeLoPagado } from './ya-pagado.js';
import type { NovedadValuada } from './valuacion.js';

/**
 * El promedio diario de la semana anterior al asueto (CT art. 129): lo devengado por días, tareas y horas entre los días
 * laborados. Si no trabajó esa semana, se paga el salario diario de la condición (lo que favorece a la persona); sin
 * salario (destajo puro), no hay con qué promediar y el asueto queda en cero.
 */
function promedioDiario(
  asueto: { fecha: string; tramo: TramoDeCalculo },
  valuadas: readonly NovedadValuada[],
  contexto: ContextoDeCalculo,
): Fraccion {
  const { fecha, tramo } = asueto;
  const anterior = sumarDias(inicioDeLaSemana(fecha, contexto.entrada.fechaAncla), -7);
  const semana = devengadoDeLaSemana(anterior, valuadas);
  const laborados = diasLaboradosDeJornalero(
    semana.map(({ novedad }) => novedad),
    contexto.entrada.tramos,
  );
  const base = semana.reduce((suma, { monto }) => suma + monto, 0);
  if (base > 0 && laborados.num > 0n) return entre(fraccion(base), laborados);
  return salarioDiario(tramo.condicion, contexto.convencion) ?? fraccion(0);
}

/**
 * Una línea de asueto pagado por cada asueto del período (calendario de ley y fiesta de la localidad) dentro de la
 * relación, con el promedio de la semana anterior; la mitad si es medio día (D22-6). A sueldo por mes, quincena o
 * semana ya está incluido. En una complementaria paga la diferencia contra el asueto que la planilla aprobada ya pagó esa
 * semana (el promedio cambia si se olvidó un día), y suma días a la bonificación solo si no se habían pagado (§24).
 */
export function calcularAsuetos(contexto: ContextoDeCalculo, valuadas: readonly NovedadValuada[]): LineasConDias {
  const resultado = sinLineas();
  const { asuetos, periodo, tramos, fechaAncla, yaPagado } = contexto.entrada;
  const cuenta = new CuentaDeLoPagado(yaPagado.asueto);
  for (const asueto of asuetos.filter(({ fecha }) => estaEnElRango(fecha, periodo))) {
    const tramo = tramos.find((candidato) => estaEnElRango(asueto.fecha, candidato));
    if (tramo === undefined || !pagaAsueto(tramo.condicion)) continue;
    const dias = asueto.medioDia ? fraccion(1, 2) : fraccion(1);
    const promedio = promedioDiario({ fecha: asueto.fecha, tramo }, valuadas, contexto);
    const semanaDesde = inicioDeLaSemana(asueto.fecha, fechaAncla);
    const { monto, yaHabiaPago } = cuenta.diferencia(semanaDesde, aEntero(por(promedio, dias)));
    if (monto <= 0) continue;
    resultado.lineas.push(
      lineaDe(contexto.conceptoDeSistema('asueto_pagado'), {
        monto,
        origen: 'sistema',
        cantidad: aTexto(dias),
        base: aEntero(promedio),
        semanaDesde,
      }),
    );
    if (tramo.condicion.tipoDePago !== 'sueldo' && !yaHabiaPago) sumarDiasAlTramo(resultado, tramo, dias);
  }
  return resultado;
}
