/** «Ventas pendientes de factura» (D3): una parte por cada régimen que tenga algo que decir a esa fecha. */
import type { VentasSinFacturaEnContabilidad } from '../../../../core/contratos/contabilidad-ventas-sin-factura.contratos.js';
import type { CuerpoDeReporte } from '../reporte.js';
import { cuerpoGeneral } from './cuerpo-general.js';
import { libroDe } from './en-contabilidad.js';
import { ventasConIvaPendiente } from './general.js';
import type { Parte } from './parte.js';
import { cuerpoDePequeno, esDePequeno, type DelDia } from './pequeno.js';
import type { VentaSinFacturaLeida } from './tipos.js';

export interface DatosDePendientes {
  hasta: string;
  ventas: readonly VentaSinFacturaLeida[];
  contabilidad: VentasSinFacturaEnContabilidad | null;
  /** El régimen de la empresa a esa fecha. */
  regimenIva: string | null;
  delDia: DelDia | null;
  conLibro: boolean;
  verTodas: boolean;
}

const VACIO = 'No hay ventas pendientes de factura a esa fecha.';

const hayDeGeneral = ({ regimenIva, ventas, contabilidad }: DatosDePendientes): boolean =>
  regimenIva === 'general' ||
  ventas.some((venta) => venta.regimenIva === 'general') ||
  (contabilidad?.movimientos.length ?? 0) > 0;

const hayDePequeno = ({ regimenIva, ventas, delDia }: DatosDePendientes): boolean =>
  esDePequeno({ regimenIva }) || ventas.some(esDePequeno) || (delDia?.facturas.length ?? 0) > 0;

function partesDe(datos: DatosDePendientes): Parte[] {
  const { ventas, contabilidad, hasta } = datos;
  const corte = { libro: libroDe(contabilidad), hasta };
  const pequeno = hayDePequeno(datos);
  const general = hayDeGeneral(datos) || !pequeno;
  const { delDia, verTodas, conLibro } = datos;
  const yaDijoQueEsParcial = general && contabilidad !== null;
  return [
    ...(general ? [cuerpoGeneral({ ...datos, ...ventasConIvaPendiente(ventas, corte) })] : []),
    ...(pequeno
      ? [cuerpoDePequeno({ ventas, corte, delDia, verTodas, conLibro, junto: general, yaDijoQueEsParcial })]
      : []),
  ];
}

export function armarPendientesDeFactura(datos: DatosDePendientes): CuerpoDeReporte {
  const partes = partesDe(datos);
  const secciones = partes.flatMap((parte) => parte.secciones);
  const vacio = secciones.every(({ clave, filas }) => clave === 'resumen' || filas.length === 0);
  return {
    secciones,
    totales: partes.flatMap((parte) => parte.totales),
    notas: [...(vacio ? [VACIO] : []), ...partes.flatMap((parte) => parte.notas)],
  };
}
