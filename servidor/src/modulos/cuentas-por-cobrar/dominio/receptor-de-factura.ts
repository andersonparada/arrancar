import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { normalizarNit } from '../../core/compartido/dominio/objetos-valor/nit.js';
import type { ReceptorDeDocumento } from '../../core/contratos/facturacion-fel.contratos.js';

export const NOMBRE_DEL_CONSUMIDOR_FINAL = 'Consumidor Final';

/** Lo que la empresa hace con el NIT o CUI en las ventas bajo el tope de consumidor final. */
export const AJUSTES_DE_NIT_EN_VENTAS_MENORES = ['sugerir', 'no_mostrar', 'obligar'] as const;
export type NitEnVentasMenores = (typeof AJUSTES_DE_NIT_EN_VENTAS_MENORES)[number];

/** El mismo código que usa Factura electrónica cuando el monto exige identificar al comprador. */
export class IdentificacionDelClienteObligatoria extends ReglaDeNegocioInfringida {
  readonly codigo = 'consumidor_final_no_admitido';

  constructor() {
    super('Esta empresa pide NIT o CUI en toda venta: elija un cliente que lo tenga.');
  }
}

/** Lo de la ficha del cliente que va en su factura. */
export interface FichaParaLaFactura {
  nombre: string;
  razonSocial: string | null;
  nit: string | null;
  dpi: string | null;
  correo: string | null;
}

export type ReceptorDeLaVenta = Pick<ReceptorDeDocumento, 'clase' | 'identificacion' | 'nombre'>;

const nombreLargo = (texto: string) => texto.slice(0, 255);

function identificacionDe({ nit, dpi }: FichaParaLaFactura): Pick<ReceptorDeLaVenta, 'clase' | 'identificacion'> {
  const limpio = nit ? normalizarNit(nit) : '';
  if (limpio && limpio !== 'CF') return { clase: 'nit', identificacion: limpio };
  const cui = dpi?.replace(/[\s-]/g, '') ?? '';
  return cui ? { clase: 'cui', identificacion: cui } : { clase: 'cf', identificacion: 'CF' };
}

/**
 * A nombre de quién sale la factura: el NIT de la ficha, si no su CUI, y si no hay ficha o no tiene ninguno, a
 * consumidor final. La venta sin ficha admite un nombre escrito (no crea cliente).
 */
export function receptorDeLaVenta(ficha: FichaParaLaFactura | null, nombreEscrito: string | null): ReceptorDeLaVenta {
  if (!ficha) {
    const nombre = nombreEscrito?.trim() || NOMBRE_DEL_CONSUMIDOR_FINAL;
    return { clase: 'cf', identificacion: 'CF', nombre: nombreLargo(nombre) };
  }
  return { ...identificacionDe(ficha), nombre: nombreLargo(ficha.razonSocial?.trim() || ficha.nombre) };
}

/** @throws IdentificacionDelClienteObligatoria si la empresa obliga a identificar y va a consumidor final. */
export function exigirIdentificacion(receptor: ReceptorDeLaVenta, ajuste: NitEnVentasMenores): void {
  if (receptor.clase === 'cf' && ajuste === 'obligar') throw new IdentificacionDelClienteObligatoria();
}
