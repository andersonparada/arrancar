import { comoPropietario } from './consultas-de-propietario.js';

const TABLA = 'cuentas_por_cobrar.certificaciones_fel';

async function disparadores(accion: 'enable' | 'disable'): Promise<void> {
  for (const tabla of [TABLA, 'cuentas_por_cobrar.ventas']) {
    await comoPropietario(`alter table ${tabla} ${accion} trigger user`, []);
  }
}

/**
 * Le pone a la venta una factura ya transcrita de ese tipo (con `null`, se la quita). Solo para reusar una venta entre
 * pruebas de reportes: el dueño apaga los disparadores mientras la escribe.
 */
export async function conFacturaDeTipo(ventaId: string, tipoDte: string | null): Promise<void> {
  await disparadores('disable');
  await comoPropietario(
    tipoDte === null
      ? `update cuentas_por_cobrar.ventas set motivo_de_control = null, certificacion_id = null where id = $1`
      : `with factura as (insert into ${TABLA}
           (empresa_id, origen, medio, autorizacion, tipo_dte, serie, numero, fecha_de_emision, nit_del_emisor,
            verificacion, escrita_por)
           select empresa_id, 'venta_de_control', 'transcripcion', gen_random_uuid(), '${tipoDte}', 'A', '1', fecha,
                  '12345679', 'sin_verificar', vendida_por from cuentas_por_cobrar.ventas where id = $1 returning id)
         update cuentas_por_cobrar.ventas set motivo_de_control = 'fel_externa',
           certificacion_id = (select id from factura) where id = $1`,
    [ventaId],
  );
  await disparadores('enable');
}

/** Cambia el régimen copiado en la venta, la clase fiscal de su línea y su total (el precio lleva el IVA incluido). */
export async function fijarVenta(
  ventaId: string,
  cambios: { regimen: string | null; claseFiscal?: string; total?: string },
): Promise<void> {
  const { regimen, claseFiscal = 'gravada', total = '50.00' } = cambios;
  await comoPropietario(
    'update cuentas_por_cobrar.lineas_de_venta set clase_fiscal = $2, precio_unitario = $3, total = $3 where venta_id = $1',
    [ventaId, claseFiscal, total],
  );
  await comoPropietario(
    'update cuentas_por_cobrar.ventas set regimen_iva = $2, subtotal = $3, total = $3 where id = $1',
    [ventaId, regimen, total],
  );
}
