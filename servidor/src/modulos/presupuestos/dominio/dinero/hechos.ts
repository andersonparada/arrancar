/** Lo que consume lo previsto: las compras del libro, las ventas y las planillas que ya ocurrieron. */
import type { HechoDeDinero } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import type { DatosDelDinero } from './entrada.js';
import type { HechoQueConsume } from './previsto.js';

/** Una venta consume ingresos; una planilla, lo devengado y aparte su cuota patronal. */
function deUnHecho(hecho: HechoDeDinero): HechoQueConsume[] {
  const { id, registradoEn, mes, clase, corrigeId, consumeCentavos, patronalCentavos = 0 } = hecho;
  const base = { id, registradoEn, mes, centavos: consumeCentavos, documentoId: id, corrigeId };
  if (clase === 'venta') return [{ ...base, medidas: ['ingreso'] }];
  const devengado: HechoQueConsume = { ...base, medidas: ['planilla'] };
  return [devengado, { ...devengado, id: `${id}:patronal`, centavos: patronalCentavos, soloDelMes: true }];
}

export function hechosDe(datos: DatosDelDinero): HechoQueConsume[] {
  const { compras, aportes } = datos;
  return [...compras, ...aportes.flatMap((aporte) => aporte.hechos ?? []).flatMap(deUnHecho)];
}
