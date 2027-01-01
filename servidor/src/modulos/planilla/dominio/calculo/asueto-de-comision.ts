import { ASUETO_DE_COMISION, sextaParte, SEPTIMO_DE_COMISION, tieneSueldoPorMesOQuincena } from './comision.js';
import { condicionDeLaFecha, esDescanso } from './condicion-de-la-fecha.js';
import type { ContextoDeCalculo } from './contexto.js';
import { comisionesPropias, contextoGanado, cuentaDelAsuetoDeComision } from './cuenta-del-asueto-de-comision.js';
import { aTexto } from './fraccion.js';
import { lineaDe, sumaDeLineas } from './lineas.js';
import type { ComisionGanada } from './periodo-ganado.js';
import type { LineaCalculada } from './salida.js';

/** La sexta parte de los asuetos que no caen en descanso y cuya condición la paga, en una línea. */
function sextaDeLosAsuetos(asuetos: readonly LineaCalculada[], contexto: ContextoDeCalculo): LineaCalculada[] {
  const ganado = contextoGanado(contexto);
  const enDiaDeTrabajo = ({ fechaDelAsueto }: LineaCalculada) => {
    const condicion = condicionDeLaFecha(fechaDelAsueto!, ganado);
    if (condicion === undefined || esDescanso(fechaDelAsueto!, ganado)) return false;
    return contexto.entrada.configuracion.comisionConSueldo || !tieneSueldoPorMesOQuincena(condicion);
  };
  const base = sumaDeLineas(asuetos, enDiaDeTrabajo);
  if (sextaParte(base) <= 0) return [];
  const datos = { monto: sextaParte(base), origen: 'sistema', base, valor: '6' } as const;
  const fechaDelAsueto = asuetos.find(enDiaDeTrabajo)!.fechaDelAsueto;
  return [lineaDe(contexto.conceptoDeSistema(SEPTIMO_DE_COMISION), { ...datos, fechaDelAsueto })];
}

/** Las líneas del asueto de unas comisiones ya ubicadas en sus días, con su sexta parte. */
export function lineasDelAsuetoDe(contexto: ContextoDeCalculo, propias: readonly ComisionGanada[]): LineaCalculada[] {
  const deAsueto = cuentaDelAsuetoDeComision(contexto, propias).pagos.map(({ fecha, monto, base, dias }) => {
    const datos = { monto, origen: 'sistema', base, valor: aTexto(dias) } as const;
    return lineaDe(contexto.conceptoDeSistema(ASUETO_DE_COMISION), { ...datos, fechaDelAsueto: fecha });
  });
  return [...deAsueto, ...sextaDeLosAsuetos(deAsueto, contexto)];
}

/**
 * El asueto de la comisión, aparte (siempre a quien cobra solo comisión; a los demás, si la empresa lo encendió). La
 * cuenta está en `cuenta-del-asueto-de-comision`. Sin piso diario: el complemento al mínimo ya lo cubre.
 */
export const lineasDelAsuetoDeComision = (
  contexto: ContextoDeCalculo,
  lineas: readonly LineaCalculada[],
): LineaCalculada[] => lineasDelAsuetoDe(contexto, comisionesPropias(contexto, lineas));
