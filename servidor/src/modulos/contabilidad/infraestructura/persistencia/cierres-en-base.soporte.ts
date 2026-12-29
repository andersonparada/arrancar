/** Apoyo de las pruebas de la constancia del cierre: partidas de cierre y traslado y constancias con SQL directo. */
import { comoPropietario, contabilizar, partidaEnBorrador, type EmpresaDePrueba } from './partidas-en-base.soporte.js';

/** El dueño de la base, sin disparadores: para dejar datos como los dejará el cierre, sin pasar por él. */
export const sinDisparadores = (texto: string) => comoPropietario(`set session_replication_role = replica; ${texto}`);

/**
 * Una partida ya contabilizada, convertida en la de cierre (mes 13) o en la de traslado. Se escribe en enero del año
 * siguiente para no dejar meses abiertos en el que se va a cerrar.
 */
export async function partidaDelCierre(
  empresa: EmpresaDePrueba,
  tipo: 'cierre' | 'traslado',
  ejercicio = 2026,
): Promise<string> {
  const enero = `${ejercicio + 1}-01-01`;
  const lineas: [string, number, number][] = [
    [empresa.caja, 100, 0],
    [empresa.banco, 0, 100],
  ];
  const id = await partidaEnBorrador(empresa, lineas, { fecha: enero });
  await contabilizar(empresa, id);
  const [fecha, anio, mes] = tipo === 'cierre' ? [`${ejercicio}-12-31`, ejercicio, 13] : [enero, ejercicio + 1, 1];
  await sinDisparadores(
    `insert into contabilidad.periodos (empresa_id, ejercicio, mes, desde, hasta)
     values ('${empresa.contexto.empresaId}', ${anio}, ${mes}, '${fecha}', '${fecha}') on conflict do nothing;
     update contabilidad.partidas set tipo = '${tipo}', fecha = '${fecha}', ejercicio = ${anio}, mes = ${mes}
      where id = '${id}'`,
  );
  return id;
}

export interface DatosDeConstancia {
  ejercicio?: number;
  cierre?: string;
  traslado?: string;
}

const cita = (id: string | undefined) => (id ? `'${id}'` : 'null');

/** El `insert` de una constancia de la empresa, con todas las cifras en cero. */
export const insertarConstancia = (empresa: EmpresaDePrueba, datos: DatosDeConstancia = {}) =>
  `insert into contabilidad.cierres_de_ejercicio (empresa_id, ejercicio, partida_de_cierre_id, partida_de_traslado_id,
     destino, resultado, resultado_de_anteriores, resultado_neto_de_la_apertura, isr_registrado, retiros_trasladados)
   values ('${empresa.contexto.empresaId}', ${datos.ejercicio ?? 2026}, ${cita(datos.cierre)}, ${cita(datos.traslado)},
     'resultados_acumulados', 0, 0, 0, 0, 0)`;
