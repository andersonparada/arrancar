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

/** La comisión de quien tiene sueldo mensual no trae aparte la sexta parte del descanso: se avisa hasta PL-COM. */
function comisionConSueldo({ entrada }: ContextoDeCalculo, lineas: readonly LineaCalculada[]): AvisoDeRecibo[] {
  const conSueldoMensual = entrada.tramos.some(({ condicion }) => condicion.unidadDelSalario === 'mes');
  const comision = lineas.some(({ naturaleza, monto }) => naturaleza === 'comision' && monto > 0);
  return conSueldoMensual && comision ? [{ codigo: 'comision_sin_descanso', detalle: null }] : [];
}

/** Los dos avisos temporales de PL-DESC-a sobre pagos que todavía no traen el día de descanso. */
export const avisosDelDescansoPendiente = (
  contexto: ContextoDeCalculo,
  lineas: readonly LineaCalculada[],
): AvisoDeRecibo[] => [...sueldoDeMixto(contexto, lineas), ...comisionConSueldo(contexto, lineas)];
