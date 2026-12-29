import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import type { EntradaPorFacturarAlCorte } from '../../aplicacion/puertos/lecturas-para-contabilidad.js';
import { aCentavosEnteros } from '../../dominio/decimales.js';
import { NOMBRE_DE_CLASE } from '../../dominio/documento.js';
import { diasEntre } from '../../dominio/fechas.js';

type Fila = {
  numero: number;
  proveedor_id: string;
  tercero_id: string;
  fecha: string;
  monto: string;
  pendiente: boolean;
  sin_precio: boolean;
};

/** Las entradas por facturar vigentes hasta `fecha`, de todas las bodegas de la empresa activa. */
export async function entradasPorFacturarAl(fecha: string): Promise<EntradaPorFacturarAlCorte[]> {
  const { rows } = await transaccionEnCurso().execute<Fila>(sql`
    select p.numero, p.proveedor_id, proveedor.tercero_id, p.fecha::text as fecha, p.monto::numeric(14,2)::text as monto,
           p.pendiente, p.sin_precio
      from inventarios.por_facturar_al(${fecha}::date) p
      join ${proveedores} as proveedor on proveedor.id = p.proveedor_id
     order by p.numero`);
  return rows.map((fila) => ({
    numero: fila.numero,
    proveedorId: fila.proveedor_id,
    terceroId: fila.tercero_id,
    fecha: fila.fecha,
    centavos: aCentavosEnteros(fila.monto),
    pendiente: fila.pendiente,
    sinPrecio: fila.sin_precio,
  }));
}

/** Lo que el cierre de un mes dice de «Me llegó»: lo anotado sin precio y lo que sigue sin factura al día `fin`. */
export async function entradasPorFacturarDelCierre(fin: string, cuantas: number) {
  const entradas = await entradasPorFacturarAl(fin);
  const grupo = (elegidas: readonly EntradaPorFacturarAlCorte[]) => ({
    cantidad: elegidas.length,
    referencias: elegidas.slice(0, cuantas).map((e) => `${NOMBRE_DE_CLASE.entrada_por_facturar} ${e.numero}`),
  });
  const sinFactura = entradas.filter((e) => e.pendiente);
  const dias = sinFactura.map((e) => diasEntre(e.fecha, fin));
  return {
    entradasSinPrecio: grupo(entradas.filter((e) => e.sinPrecio)),
    entradasSinFactura: { ...grupo(sinFactura), diasDeLaMasAntigua: Math.max(0, ...dias) },
  };
}
