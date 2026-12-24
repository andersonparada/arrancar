/** El pago a un proveedor como se hace en la pantalla: autorizar, meter en una contraseña y pagar con nota de débito. */
import { aCentavos } from '../modulos/core/compartido/dominio/centavos.js';
import type { ClienteDeDemo } from './cliente.js';
import { q } from './comunes.js';

const RUTA = '/api/cuentas-por-pagar';

interface Cargo {
  id: string;
  saldo: string;
  estado: string;
}

export interface PagoAProveedor {
  proveedorId: string;
  cuentaBancariaId: string;
  fecha: string;
  /** Solo lo emitido hasta ese día. */
  hasta: string;
  /** Lo que se paga, en centavos, si no es todo: se aplica en el orden de los documentos. */
  monto?: number;
  /** Quien autoriza, si no es quien paga: nadie autoriza lo que él mismo ingresó. */
  autorizador?: ClienteDeDemo;
}

function aplicar(cargos: Cargo[], monto: number): { cargoId: string; monto: string }[] {
  let resto = monto;
  return cargos.flatMap(({ id, saldo }) => {
    const parte = Math.min(resto, aCentavos(saldo));
    resto -= parte;
    return parte > 0 ? [{ cargoId: id, monto: q(parte) }] : [];
  });
}

export type Contrasena = Pick<PagoAProveedor, 'proveedorId' | 'fecha' | 'hasta' | 'autorizador'>;

/** Deja lo que se le debe completo, autorizado y en una contraseña: listo para pagar. */
export async function dejarListoParaPagar(cliente: ClienteDeDemo, contrasena: Contrasena): Promise<Cargo[]> {
  const { proveedorId, fecha, hasta, autorizador = cliente } = contrasena;
  const consulta = `${RUTA}/documentos?proveedorId=${proveedorId}&conSaldo=true&emitidosHasta=${hasta}&limite=200`;
  const { elementos } = await cliente.get<{ elementos: Cargo[] }>(consulta);
  const documentos = elementos.filter(({ saldo }) => aCentavos(saldo) > 0);
  const ids = documentos.map(({ id }) => id);
  const nuevos = documentos.filter(({ estado }) => estado === 'pendiente').map(({ id }) => ({ id }));
  if (nuevos.length > 0) await cliente.post(`${RUTA}/documentos/registrar`, { documentos: nuevos });
  await autorizador.post(`${RUTA}/documentos/autorizar`, { ids });
  await cliente.post(`${RUTA}/contrasenas`, { proveedorId, fecha, fechaDePago: fecha, documentos: ids });
  return documentos;
}

export async function pagarAlProveedor(cliente: ClienteDeDemo, pago: PagoAProveedor): Promise<void> {
  const { proveedorId, cuentaBancariaId, fecha, monto } = pago;
  const documentos = await dejarListoParaPagar(cliente, pago);
  const total = documentos.reduce((suma, { saldo }) => suma + aCentavos(saldo), 0);
  await cliente.post(`${RUTA}/pagos`, {
    forma: 'nota_de_debito',
    proveedorId,
    cuentaBancariaId,
    fecha,
    referencia: `Pago del ${fecha}`,
    aplicaciones: aplicar(documentos, monto ?? total),
  });
}
