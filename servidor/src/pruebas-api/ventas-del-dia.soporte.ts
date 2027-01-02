/** El escenario de la factura del día (D1-i): un pequeño contribuyente que vende maíz al precio que diga la prueba. */
import { randomUUID } from 'node:crypto';
import type { ClienteApi, Respuesta } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa, HOY } from './soporte/escenario-de-documentos.js';
import { registrarCliente, RUTA_DOCUMENTOS_DE_VENTA as LIBRO } from './soporte/escenario-de-ventas.js';
import { crearProducto, type EscenarioConDescarga } from './ventas-con-descarga.soporte.js';
import { prepararConFactura, type EscenarioConFactura } from './ventas-con-factura.soporte.js';
import { conceptoDelMaiz } from './ventas-ligadas.soporte.js';
import { vender } from './ventas-vcj8.soporte.js';

interface VentaAnotada {
  id: string;
  lineas: { id: string }[];
}

interface DatosDeLaFactura extends Record<string, unknown> {
  /** Con ventas, es la respuesta «sí, es la factura del día». */
  ventas?: { id: string }[];
  quien?: ClienteApi;
}

export interface EscenarioDelDia extends EscenarioConFactura {
  /** Un cliente sin NIT ni CUI. */
  sinNit: string;
  venta(precio: string, cambios?: Record<string, unknown>, cantidad?: string): Promise<VentaAnotada>;
  factura(total: string, datos?: DatosDeLaFactura): Promise<Respuesta>;
}

export async function prepararFacturaDelDia(
  entorno: EntornoApi,
  nombre: string,
  otros: string[] = [],
): Promise<EscenarioDelDia> {
  const e = await prepararConFactura(entorno, nombre, otros);
  await configurarEmpresa(e.cuenta, { regimenIva: 'pequeno_contribuyente' });
  const conceptoId = await conceptoDelMaiz(e);
  const { clienteId: sinNit } = await registrarCliente(e.cuenta, 'Doña Chonita');
  const productos = new Map<string, string>();
  const productoDe = async (precio: string): Promise<string> => {
    const datos = { articuloId: e.articuloId, descarga: 'existencia', precio, conceptoDeIngresoId: conceptoId };
    const id = productos.get(precio) ?? (await crearProducto(e as unknown as EscenarioConDescarga, datos));
    productos.set(precio, id);
    return id;
  };
  let numero = 0;
  return {
    ...e,
    sinNit,
    async venta(precio, cambios = {}, cantidad = '1') {
      const monto = (Number(precio) * Number(cantidad)).toFixed(2);
      return vender(e, {
        motivoDeControl: 'contingencia',
        lineas: [{ productoId: await productoDe(precio), cantidad }],
        pagos: [{ medioId: e.medios.efectivo, monto }],
        ...cambios,
      });
    },
    factura(total, { ventas, quien = e.dueno, ...cambios } = {}) {
      numero += 1;
      return quien.post(LIBRO, {
        ...{ tipo: 'factura_pequeno_contribuyente', serie: 'DIA', numero: String(numero), fechaEmision: HOY },
        lineas: [{ conceptoDeIngresoId: conceptoId, total }],
        ...(ventas && { ventasAnotadas: ventas.map(({ id }) => id), facturaDelDia: true }),
        ...cambios,
      });
    },
  };
}

export async function regularizacionDe(ventaId: string) {
  const filas = await comoPropietario<{ vigente: boolean; monto: string; dia: string; diferencia: string }>(
    `select rv.vigente, rv.monto, r.dia_de_las_ventas::text as dia, r.diferencia
     from cuentas_por_cobrar.regularizacion_ventas rv
     join cuentas_por_cobrar.regularizaciones r on r.id = rv.regularizacion_id
     where rv.venta_id = $1 order by rv.vigente desc`,
    [ventaId],
  );
  return filas[0];
}

/** Repite una venta anotada tantas veces: sirve para el límite sin vender quinientas veces. */
export async function copiarVenta(ventaId: string, veces: number): Promise<string[]> {
  const [tabla] = await comoPropietario<{ columnas: string; copiadas: string }>(
    `select string_agg(quote_ident(column_name), ',' order by ordinal_position) as columnas,
       string_agg('copia.' || quote_ident(column_name), ',' order by ordinal_position) as copiadas
     from information_schema.columns
     where table_schema = 'cuentas_por_cobrar' and table_name = 'ventas' and is_generated = 'NEVER'`,
    [],
  );
  const ids = Array.from({ length: veces }, () => randomUUID());
  await comoPropietario(
    `insert into cuentas_por_cobrar.ventas (${tabla!.columnas})
     select ${tabla!.copiadas} from cuentas_por_cobrar.ventas v
     cross join unnest($2::uuid[]) with ordinality as nueva(id_nuevo, n)
     cross join lateral jsonb_populate_record(v, jsonb_build_object('id', nueva.id_nuevo, 'numero', 10000 + nueva.n, 'numero_impreso', 'CV-' || lpad((10000 + nueva.n)::text, 6, '0'),
       'clave_de_idempotencia', gen_random_uuid())) copia
     where v.id = $1`,
    [ventaId, ids],
  );
  return ids;
}

/** El total de la factura que cubre la venta y su diferencia con las ventas. */
export const enElLibro = async (ventaId: string) => {
  const [fila] = await comoPropietario<{ total: string; diferencia: string }>(
    `select d.total::text as total, r.diferencia
     from cuentas_por_cobrar.regularizacion_ventas rv
     join cuentas_por_cobrar.regularizaciones r on r.id = rv.regularizacion_id
     join libro_de_ventas.documentos d on d.id = r.documento_de_libro_id
     where rv.venta_id = $1 and rv.vigente`,
    [ventaId],
  );
  return fila;
};

/** Lo que quedó en cada renglón de esa factura, de menor a mayor. */
export const renglonesDeLaFacturaDe = async (ventaId: string) =>
  (
    await comoPropietario<{ total: string }>(
      `select l.total::text as total from cuentas_por_cobrar.regularizacion_ventas rv
       join cuentas_por_cobrar.regularizaciones r on r.id = rv.regularizacion_id
       join libro_de_ventas.lineas_de_documento l on l.documento_id = r.documento_de_libro_id
       where rv.venta_id = $1 and rv.vigente order by l.total`,
      [ventaId],
    )
  ).map(({ total }) => total);
