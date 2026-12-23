import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { LineaDeDocumentoRegistrado } from '../../../../core/contratos/libro-de-compras.contratos.js';
import type { ContextoDeReglas, LineaPlanificada } from '../plan-de-hecho.js';
import { fechaDeLaFacturaAfectada, type FacturaAfectada } from './fecha-de-efecto-de-la-compra.js';
import { RECUPERACION_DE_COSTOS } from './recuperacion-de-costos.js';

/** Lo que se carga o se abona al gasto de una línea: todo menos el IVA (que va aparte). */
const costoSinIva = (linea: LineaDeDocumentoRegistrado) => linea.totalCentavos - linea.ivaCentavos;

/** La cuenta del gasto de una línea: la de su concepto. */
const cuentaDelGasto = (linea: LineaDeDocumentoRegistrado): Pick<LineaPlanificada, 'rol' | 'llave'> => ({
  rol: 'gasto_por_concepto',
  llave: linea.conceptoId,
});

/** El puente por el que pasa el costo de la línea, o `null` si va directo al gasto. */
function puenteDe(linea: LineaDeDocumentoRegistrado): RolDeCuenta | null {
  if (linea.enPuenteDeInventario) return 'puente_compras_de_inventario';
  return linea.esActivoFijo ? 'puente_compras_de_activos' : null;
}

/**
 * La línea cuyo costo está en un puente: este lleva lo mismo que el auxiliar (`total − IVA + IVA no acreditable`) en una
 * sola línea, así que recibir la mercadería o capitalizar el activo lo cancela al centavo.
 */
function lineasDelPuente(
  linea: LineaDeDocumentoRegistrado,
  { puente, lado }: { puente: RolDeCuenta; lado: 'debe' | 'haber' },
): LineaPlanificada[] {
  const enLado = (monto: number) => (lado === 'debe' ? { debe: monto, haber: 0 } : { debe: 0, haber: monto });
  return [
    { rol: puente, ...enLado(costoSinIva(linea) + linea.ivaNoAcreditableCentavos) },
    { rol: 'iva_credito_fiscal', ...enLado(linea.ivaCentavos - linea.ivaNoAcreditableCentavos) },
  ];
}

/** Las líneas de gasto y de IVA de un documento, del lado de la compra: lo que sube el gasto y el crédito fiscal. */
export function lineasDeCostoDeLaCompra(lineas: readonly LineaDeDocumentoRegistrado[]): LineaPlanificada[] {
  return lineas.flatMap((linea) => {
    const puente = puenteDe(linea);
    if (puente) return lineasDelPuente(linea, { puente, lado: 'debe' });
    const gasto = cuentaDelGasto(linea);
    return [
      { ...gasto, debe: costoSinIva(linea), haber: 0 },
      { rol: 'iva_no_acreditable', debe: linea.ivaNoAcreditableCentavos, haber: 0, alternativa: gasto },
      { rol: 'iva_credito_fiscal', debe: linea.ivaCentavos - linea.ivaNoAcreditableCentavos, haber: 0 },
    ];
  });
}

/**
 * Si el ejercicio de una factura ya cerró, o es de un año anterior al del inicio contable: una nota que la corrige no
 * rebaja el gasto. Empezar a mitad de año no cierra el ejercicio.
 */
export function esDeEjercicioCerrado(factura: FacturaAfectada | null | undefined, contexto: ContextoDeReglas): boolean {
  if (!factura) return false;
  const ejercicio = Number(fechaDeLaFacturaAfectada(factura, contexto.inicioDeLaEmpresa).slice(0, 4));
  return contexto.ejerciciosCerrados.has(ejercicio) || ejercicio < Number(contexto.fechaDeInicio.slice(0, 4));
}

/**
 * Lo que una nota de crédito abona: el gasto se rebaja (en un ejercicio cerrado es otro ingreso) y el IVA siempre vuelve
 * a `iva_credito_fiscal` en el período de la nota (E-2). La de una línea de un puente abona el puente.
 */
export function lineasDeCostoDeLaNota(
  lineas: readonly LineaDeDocumentoRegistrado[],
  ejercicioCerrado: boolean,
): LineaPlanificada[] {
  return lineas.flatMap((linea) => {
    // La nota de una línea de un puente lo abona aunque el ejercicio de la factura esté cerrado.
    const puente = puenteDe(linea);
    if (puente) return lineasDelPuente(linea, { puente, lado: 'haber' });
    const gasto = ejercicioCerrado ? RECUPERACION_DE_COSTOS : cuentaDelGasto(linea);
    return [
      { ...gasto, debe: 0, haber: costoSinIva(linea) },
      { rol: 'iva_no_acreditable', debe: 0, haber: linea.ivaNoAcreditableCentavos, alternativa: gasto },
      { rol: 'iva_credito_fiscal', debe: 0, haber: linea.ivaCentavos - linea.ivaNoAcreditableCentavos },
    ];
  });
}
