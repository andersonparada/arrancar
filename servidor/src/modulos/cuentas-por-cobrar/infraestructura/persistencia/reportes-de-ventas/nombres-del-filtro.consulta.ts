import { sql } from 'drizzle-orm';
import type { SolicitudDeReporte } from '../../../aplicacion/reportes-de-ventas/definicion-de-reporte.js';
import { filasDe, nombreDeUsuario } from './comunes.sql.js';

const NO_ENCONTRADO = 'no encontrado';

async function nombre(consulta: ReturnType<typeof sql>): Promise<string> {
  const [fila] = await filasDe<{ nombre: string | null }>(consulta);
  return fila?.nombre ?? NO_ENCONTRADO;
}

const deCaja = (id: string) => sql`select nombre from cuentas_por_cobrar.cajas where id = ${id}`;
const deForma = (id: string) => sql`select nombre from cuentas_por_cobrar.formas_de_venta where id = ${id}`;
/** Solo de quien pertenece a la empresa: el id llega de la pantalla. */
const deUsuario = (id: string) =>
  sql`select ${nombreDeUsuario('e.usuario_id')} as nombre from core.empresa_usuarios e
    where e.usuario_id = ${id} and e.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid`;

/** La línea de filtros que se imprime: con los nombres de lo elegido. */
export async function nombresDelFiltro(solicitud: SolicitudDeReporte): Promise<[string, string][]> {
  const { cajaId, formaId, vendedorId, usuarioId, clase, estado, tipo, anio, accion, recurso } = solicitud;
  const elegidos: [string, string | undefined][] = [
    ['Caja', cajaId && (await nombre(deCaja(cajaId)))],
    ['Forma', formaId && (await nombre(deForma(formaId)))],
    ['Vendedor', vendedorId && (await nombre(deUsuario(vendedorId)))],
    ['Usuario', usuarioId && (await nombre(deUsuario(usuarioId)))],
    ['Clase', clase === 'todas' ? undefined : clase],
    ['Estado', estado],
    ['Tipo', tipo],
    ['Año', anio === undefined ? undefined : String(anio)],
    ['Acción', accion],
    ['Registro', recurso],
  ];
  return elegidos.filter((par): par is [string, string] => Boolean(par[1]));
}
