import { exigirAjusteDePrestacion } from '../../../dominio/ajuste-de-prestacion.js';
import type { AjusteDeLinea } from '../../../dominio/ajuste-de-linea.js';
import { esDePrestacionAnual } from '../../../dominio/datos-de-planilla.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { ReciboConLineas } from '../../puertos/puertos-de-recibos.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';

/** En las demás planillas no hace nada. */
export async function exigirAjusteDeLaPrestacion(
  { loPagado }: Pick<DependenciasDeCalculo, 'loPagado'>,
  datos: { propiedades: Readonly<PropiedadesDePlanilla>; recibo: ReciboConLineas; nuevo: AjusteDeLinea },
): Promise<void> {
  const { propiedades, recibo, nuevo } = datos;
  if (!esDePrestacionAnual(propiedades.tipo)) return;
  exigirAjusteDePrestacion({
    hayEmbargo: recibo.lineas.some(({ descuentoProgramadoId }) => descuentoProgramadoId !== null),
    monto: nuevo.monto,
    tope: await loPagado.topeDeLaPrestacion(propiedades.id.valor, recibo.relacionId),
  });
}
