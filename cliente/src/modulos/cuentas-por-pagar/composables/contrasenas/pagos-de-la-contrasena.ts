import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CargoDeContrasena, FichaDeContrasena } from '../../servicios/tipos-de-contrasenas';
import { centavosDe } from '../dinero';
import { marcasDelPago, nombreDeLaForma } from '../pagos/detalles-de-pago';
import { puedePagarConLoGuardado, type SesionParaLoGuardado } from '../pagos/lo-guardado';
import { PERMISO_DE_FORMA } from '../pagos/opciones-del-pago';
import { RUTA_DE_PAGAR_CON_LO_GUARDADO } from '../../textos-de-lo-guardado';

/** Un cargo con pagos (vigentes o comprometidos por un posfechado) no se quita de la contraseña: primero se anulan sus pagos. */
export const cargoConPagos = (cargo: Pick<CargoDeContrasena, 'pagado' | 'comprometido'>): boolean =>
  (centavosDe(cargo.pagado) ?? 0) > 0 || (centavosDe(cargo.comprometido) ?? 0) > 0;

/** Los cargos que el servidor ya autorizó y todavía tienen algo disponible por pagar: lo que «Registrar pago» ofrecería. */
export const cargosPagables = (ficha: Pick<FichaDeContrasena, 'cargos'>): CargoDeContrasena[] =>
  ficha.cargos.filter((cargo) => cargo.estado === 'autorizado' && (centavosDe(cargo.disponible) ?? 0) > 0);

/**
 * «Registrar pago» se ofrece en una contraseña vigente con algo autorizado por pagar, si el usuario puede ver Pagos
 * (la ruta lo exige) y usar alguna forma; la apertura solo cuenta si hay saldos iniciales por pagar.
 */
export function puedeRegistrarPago(ficha: FichaDeContrasena, puede: (permiso: string) => boolean): boolean {
  const pagables = cargosPagables(ficha);
  const hayInicial = pagables.some(({ origen }) => origen === 'saldo_inicial');
  const formas = [PERMISO_DE_FORMA.cheque, PERMISO_DE_FORMA.nota_ligada];
  if (hayInicial) formas.push(PERMISO_DE_FORMA.cuenta_de_apertura, PERMISO_DE_FORMA.cheque_de_apertura);
  return (
    ficha.estado === 'vigente' && pagables.length > 0 && puede('cuentas-por-pagar.pagos.ver') && formas.some(puede)
  );
}

/**
 * «Pagar en efectivo» se ofrece en una contraseña vigente con algo autorizado por pagar, a quien puede repartir efectivo y ver
 * los retiros (de ahí se elige el de donde sale el dinero).
 */
export function puedePagarEnEfectivo(ficha: FichaDeContrasena, puede: (permiso: string) => boolean): boolean {
  const permitido = puede('cuentas-por-pagar.pagos.pagar-en-efectivo') && puede('cuentas-por-pagar.retiros.ver');
  return permitido && ficha.estado === 'vigente' && cargosPagables(ficha).length > 0;
}

/** Al reparto de efectivo con el proveedor y esta contraseña ya elegidos; ahí se escoge el retiro. */
export const destinoDePagoEnEfectivo = (ficha: Pick<FichaDeContrasena, 'id' | 'proveedorId'>) => ({
  name: 'cuentas-por-pagar.pagos.efectivo',
  query: { proveedorId: ficha.proveedorId, contrasenaId: ficha.id },
});

/** «Pagar con el dinero guardado» se ofrece igual, a quien además puede sacarlo y con su módulo activo. */
export const puedePagarDeLoGuardado = (ficha: FichaDeContrasena, sesion: SesionParaLoGuardado): boolean =>
  puedePagarConLoGuardado(sesion) && ficha.estado === 'vigente' && cargosPagables(ficha).length > 0;

export const destinoDePagoConLoGuardado = (ficha: Pick<FichaDeContrasena, 'id' | 'proveedorId'>) => ({
  name: RUTA_DE_PAGAR_CON_LO_GUARDADO,
  query: { proveedorId: ficha.proveedorId, contrasenaId: ficha.id },
});

/** A «Nuevo pago» con el proveedor y esta contraseña abiertos. */
export const destinoDeNuevoPago = (ficha: Pick<FichaDeContrasena, 'id' | 'proveedorId'>) => ({
  name: 'cuentas-por-pagar.pagos.nuevo',
  query: { proveedorId: ficha.proveedorId, contrasenaId: ficha.id },
});

/** Un pago en la sección «Pagos» de la ficha. */
export interface FilaDePagoDeLaContrasena {
  id: string;
  titulo: string;
  detalle: string;
  monto: string;
  marcas: string[];
  anulado: boolean;
}

/** Los pagos de la contraseña (más antiguo primero, como los manda el servidor), con lo que cada uno entregó dentro de ella. */
export function filasDePagosDeLaContrasena(
  ficha: Pick<FichaDeContrasena, 'pagos' | 'moneda'>,
): FilaDePagoDeLaContrasena[] {
  return ficha.pagos.map((pago) => ({
    id: pago.pagoId,
    titulo: `Pago ${pago.numero} · ${nombreDeLaForma(pago.forma)}`,
    detalle: formatearFecha(pago.fecha),
    monto: formatearMonto(pago.monto, ficha.moneda),
    marcas: marcasDelPago(pago),
    anulado: pago.estado === 'anulado',
  }));
}
