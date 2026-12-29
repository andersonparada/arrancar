import { sql } from 'drizzle-orm';
import type { Transaccion } from '../../../core/base-datos/conexion.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type {
  CargoDeBancarizacion,
  CompensacionSinEscritura,
  FiltroDeBancarizacion,
} from '../../aplicacion/puertos/puertos-de-bancarizacion-del-reporte.js';
import { delProveedor, type Fila } from './bancarizacion-del-reporte.drizzle.js';

/** Las compensaciones vigentes sin escritura pública con fecha en los meses pedidos. */
export async function compensacionesDelRango(transaccion: Transaccion, f: FiltroDeBancarizacion): Promise<Fila[]> {
  const { rows } = await transaccion.execute(sql`
    select p.id::text as pago_id, p.referencia, p.fecha::text as fecha, p.proveedor_id::text as proveedor_id,
           t.nombre_mostrar as proveedor_nombre, p.monto::text as monto
      from cuentas_por_pagar.pagos p
      join terceros.proveedores pr on pr.id = p.proveedor_id
      join terceros.terceros t on t.id = pr.tercero_id
     where p.empresa_id = ${f.empresaId}::uuid and p.forma = 'compensacion' and p.estado = 'vigente'
       and p.con_escritura is not true
       and p.fecha between ${f.desde}::date and ${f.hasta}::date ${delProveedor(f.proveedorId)}
     order by p.fecha, t.nombre_mostrar, p.anio_de_numero, p.numero`);
  return rows as Fila[];
}

export function aCompensacion(fila: Fila, cargos: CargoDeBancarizacion[]): CompensacionSinEscritura {
  return {
    pagoId: String(fila.pago_id),
    referencia: String(fila.referencia),
    fecha: String(fila.fecha),
    proveedorId: String(fila.proveedor_id),
    proveedorNombre: String(fila.proveedor_nombre),
    montoCentavos: aCentavos(String(fila.monto)),
    cargos,
  };
}
