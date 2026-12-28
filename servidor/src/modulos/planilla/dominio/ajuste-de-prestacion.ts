import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { AjusteDeLineaInvalido, LineaNoAjustable } from './errores-de-planilla.js';

/**
 * En la planilla de una prestación anual el ajuste con motivo solo baja lo calculado, y con un embargo en el recibo no se
 * ajusta: lo retenido se midió sobre esa cifra (PL-20c, contador M1).
 * @throws LineaNoAjustable o AjusteDeLineaInvalido.
 */
export function exigirAjusteDePrestacion(datos: { hayEmbargo: boolean; monto: number; tope: number }): void {
  const { hayEmbargo, monto, tope } = datos;
  if (hayEmbargo) {
    throw new LineaNoAjustable(
      'Este recibo tiene un descuento de ley y no se ajusta: corrija los datos y vuelva a calcular la planilla.',
    );
  }
  if (monto > tope) {
    throw new AjusteDeLineaInvalido(`El ajuste solo puede bajar lo calculado (Q${deCentavos(tope)}).`);
  }
}
