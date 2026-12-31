import { RecursoNoEncontrado } from '../../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import {
  NoHayQueSustituir,
  SustitutaEnCamino,
  VentaCerradaSinFactura,
} from '../../../../dominio/errores-de-facturas.js';
import { estadoDeLaSustitucion } from '../../../../dominio/factura-electronica.js';
import type { SolicitudesDeLaVenta } from '../../../puertos/puertos-de-certificacion-de-venta.js';
import type { FacturasDeVentas } from '../../../puertos/puertos-de-factura-electronica.js';
import type { NotasDeVenta } from '../../../puertos/puertos-de-notas-de-venta.js';
import type { TramitesFel } from '../../../puertos/puertos-de-tramites-fel.js';
import type {
  VentaCertificadaPorSustituir,
  VentasQueSeSustituyen,
} from '../../../puertos/puertos-de-venta-certificada.js';

export interface DependenciasDeRechazada {
  ventas: VentasQueSeSustituyen;
  facturas: Pick<FacturasDeVentas, 'solicitud'>;
  solicitudes: SolicitudesDeLaVenta;
}

export type VentaRechazada = VentaCertificadaPorSustituir & {
  certificacion: NonNullable<VentaCertificadaPorSustituir['certificacion']>;
};

/**
 * La venta vigente cuya factura rechazó la SAT, bloqueada y sin cerrar.
 * @throws RecursoNoEncontrado, VentaCerradaSinFactura o NoHayQueSustituir
 */
export async function tomarRechazada(
  { ventas }: Pick<DependenciasDeRechazada, 'ventas'>,
  ventaId: string,
): Promise<VentaRechazada> {
  const venta = await ventas.tomarParaSustituir(ventaId);
  if (!venta) throw new RecursoNoEncontrado('La venta');
  if (venta.cerradaSinFactura) throw new VentaCerradaSinFactura();
  const { certificacion, estado } = venta;
  if (estado !== 'vigente' || certificacion?.estadoSat !== 'rechazado') throw new NoHayQueSustituir();
  return { ...venta, certificacion };
}

/**
 * Sin ninguna sustituta en camino: la que falló en el certificador se deja atrás.
 * @returns la solicitud que una nueva reemplazaría.
 * @throws SustitutaEnCamino o SolicitudEnCurso
 */
export async function soltarLaSustituta(
  { facturas, solicitudes }: DependenciasDeRechazada,
  operador: Operador,
  ventaId: string,
): Promise<string | null> {
  const ultima = await facturas.solicitud(operador, ventaId);
  if (estadoDeLaSustitucion(ultima) !== 'rechazada_por_la_sat') {
    throw new SustitutaEnCamino();
  }
  if (ultima?.estado === 'rechazada') return solicitudes.cerrar(operador, ventaId);
  return ultima?.solicitudId ?? null;
}

export interface OtrosPapeles {
  notas: Pick<NotasDeVenta, 'deLaVenta'>;
  tramites: Pick<TramitesFel, 'vivoDeLaVenta'>;
}

/** Con una nota viva o algo esperando a la SAT, la numeración ya no se cambia sola. */
export async function tieneOtrosPapeles({ notas, tramites }: OtrosPapeles, ventaId: string): Promise<boolean> {
  if (await tramites.vivoDeLaVenta(ventaId)) return true;
  return (await notas.deLaVenta(ventaId)).some((nota) => nota.estado !== 'rechazada');
}
