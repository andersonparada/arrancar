import type { ContextoDeCalculo } from './contexto.js';
import type { LineaCalculada, AvisoDeRecibo } from './salida.js';

/**
 * El «Sueldo ordinario» (u otro salario de monto fijo) de un mixto todavía no trae el pago del día de descanso: se avisa
 * hasta PL-DESC-b.
 */
function sueldoDeMixto({ entrada }: ContextoDeCalculo, lineas: readonly LineaCalculada[]): AvisoDeRecibo[] {
  const pagados = new Set(lineas.filter(({ origen }) => origen === 'condicion').map(({ conceptoId }) => conceptoId));
  const fijos = entrada.tramos
    .filter(({ condicion }) => condicion.tipoDePago === 'mixto')
    .flatMap(({ asignados }) => asignados.map(({ concepto }) => concepto))
    .filter(
      ({ id, naturaleza, formaDeCalculo }) =>
        naturaleza === 'salario_ordinario' && formaDeCalculo === 'monto_fijo' && pagados.has(id),
    );
  const nombres = new Set(fijos.map(({ nombre, codigo }) => nombre ?? codigo));
  return [...nombres].map((detalle) => ({ codigo: 'sueldo_de_mixto_sin_descanso', detalle }));
}

/** El aviso temporal de PL-DESC-a sobre un monto fijo que todavía no trae el día de descanso. */
export const avisosDelDescansoPendiente = (
  contexto: ContextoDeCalculo,
  lineas: readonly LineaCalculada[],
): AvisoDeRecibo[] => sueldoDeMixto(contexto, lineas);
