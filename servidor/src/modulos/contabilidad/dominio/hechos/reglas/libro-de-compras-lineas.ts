import type {
  DatosDeDocumentoRegistrado,
  LineaDeDocumentoRegistrado,
} from '../../../../core/contratos/libro-de-compras.contratos.js';
import type { ContextoDeReglas, LineaPlanificada } from '../plan-de-hecho.js';

/** Lo que se carga o se abona al gasto de una línea: todo menos el IVA (que va aparte). */
const costoSinIva = (linea: LineaDeDocumentoRegistrado) => linea.totalCentavos - linea.ivaCentavos;

/** La cuenta del gasto de una línea: el activo fijo va a la puente de compras de activos; lo demás, a su concepto. */
function cuentaDelGasto(linea: LineaDeDocumentoRegistrado): Pick<LineaPlanificada, 'rol' | 'llave'> {
  return linea.esActivoFijo
    ? { rol: 'puente_compras_de_activos' }
    : { rol: 'gasto_por_concepto', llave: linea.conceptoId };
}

/** Las líneas de gasto y de IVA de un documento, del lado de la compra: lo que sube el gasto y el crédito fiscal. */
export function lineasDeCostoDeLaCompra(lineas: readonly LineaDeDocumentoRegistrado[]): LineaPlanificada[] {
  return lineas.flatMap((linea) => {
    const gasto = cuentaDelGasto(linea);
    return [
      { ...gasto, debe: costoSinIva(linea), haber: 0 },
      { rol: 'iva_no_acreditable', debe: linea.ivaNoAcreditableCentavos, haber: 0, alternativa: gasto },
      { rol: 'iva_credito_fiscal', debe: linea.ivaCentavos - linea.ivaNoAcreditableCentavos, haber: 0 },
    ];
  });
}

/** Si el ejercicio de la factura que corrige una nota ya cerró (o es anterior al inicio), el costo no se rebaja del gasto. */
export function facturaDeEjercicioCerrado(datos: DatosDeDocumentoRegistrado, contexto: ContextoDeReglas): boolean {
  const afectado = datos.documentoAfectado;
  if (!afectado) return false;
  const ejercicio = Number(afectado.fechaDeEfecto.slice(0, 4));
  return contexto.ejerciciosCerrados.has(ejercicio) || afectado.fechaDeEfecto < contexto.fechaDeInicio;
}

/**
 * Lo que una nota de crédito abona: el gasto se rebaja (en un ejercicio cerrado es otro ingreso, salvo el activo fijo,
 * que rebaja su costo) y el IVA siempre vuelve a `iva_credito_fiscal` en el período de la nota (E-2).
 */
export function lineasDeCostoDeLaNota(
  lineas: readonly LineaDeDocumentoRegistrado[],
  ejercicioCerrado: boolean,
): LineaPlanificada[] {
  return lineas.flatMap((linea) => {
    const normal = cuentaDelGasto(linea);
    const gasto = ejercicioCerrado && !linea.esActivoFijo ? { rol: 'otros_ingresos' as const } : normal;
    return [
      { ...gasto, debe: 0, haber: costoSinIva(linea) },
      { rol: 'iva_no_acreditable', debe: 0, haber: linea.ivaNoAcreditableCentavos, alternativa: gasto },
      { rol: 'iva_credito_fiscal', debe: 0, haber: linea.ivaCentavos - linea.ivaNoAcreditableCentavos },
    ];
  });
}
