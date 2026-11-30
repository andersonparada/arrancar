import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { CifraDeDeclaracion } from '../../../core/contratos/libro-de-compras.contratos.js';
import type { ResumenDelLibro } from './resumen-del-libro.js';

const monto = (clave: string, etiqueta: string, centavos: number): CifraDeDeclaracion => ({
  clave,
  etiqueta,
  tipo: 'monto',
  valor: deCentavos(centavos),
});

export interface EntradaDeLasCifras {
  resumen: ResumenDelLibro;
  /** Retenciones de IVA con constancia aplicadas al mes (sin las de la factura especial), en centavos. */
  retencionesDeIva: number;
}

/**
 * Las cifras de ventas que Libro de compras guarda en la foto de la declaración (§3.3, §7.6). Siempre devuelve las mismas
 * claves, en `0.00` si el mes no tuvo ventas: un débito conocido igual a cero (el crédito se acumula). Sin notas de
 * abono ni facturas especiales recibidas. `ventas_locales` y `exportaciones` quedan separadas para el ICT del régimen
 * primario y pecuario; el cálculo del impuesto llega después (LV-7).
 */
export function cifrasDeLaDeclaracion({ resumen, retencionesDeIva }: EntradaDeLasCifras): CifraDeDeclaracion[] {
  const { totales } = resumen;
  return [
    monto('debito', 'Débito fiscal del mes', resumen.debitoFiscalDelPeriodo),
    monto('ventas_gravadas_bienes', 'Ventas gravadas de bienes', totales.bienes),
    monto('ventas_gravadas_servicios', 'Ventas gravadas de servicios', totales.servicios),
    monto('ventas_exentas', 'Ventas exentas y no afectas', totales.exentoYNoAfecto),
    monto('exportaciones', 'Exportaciones', totales.exportacion),
    monto('ventas_locales', 'Ventas locales (sin exportaciones)', totales.ventasLocales),
    monto('ingresos', 'Ingresos del mes (sin IVA)', totales.ingresos),
    {
      clave: 'cantidad_de_operaciones',
      etiqueta: 'Cantidad de operaciones',
      tipo: 'cantidad',
      valor: String(resumen.cantidadDeOperaciones),
    },
    monto('monto_de_operaciones', 'Monto de las operaciones', resumen.montoDeOperaciones),
    monto('retenciones_de_iva', 'Retenciones de IVA con constancia', retencionesDeIva),
  ];
}
