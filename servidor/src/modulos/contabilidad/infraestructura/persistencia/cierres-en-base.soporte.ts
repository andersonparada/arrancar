/** Apoyo de las pruebas de la constancia del cierre: partidas de cierre y traslado y constancias con SQL directo. */
import { comoPropietario, partidaContabilizada, type EmpresaDePrueba } from './partidas-en-base.soporte.js';

/** El dueño de la base, sin disparadores: para dejar datos como los dejará el cierre, sin pasar por él. */
export const sinDisparadores = (texto: string) => comoPropietario(`set session_replication_role = replica; ${texto}`);

/** Una partida ya contabilizada, convertida en la de cierre (mes 13) o en la de traslado. */
export async function partidaDelCierre(
  empresa: EmpresaDePrueba,
  tipo: 'cierre' | 'traslado',
  ejercicio = 2026,
): Promise<string> {
  const id = await partidaContabilizada(empresa);
  const { empresaId } = empresa.contexto;
  const [fecha, mes] = tipo === 'cierre' ? [`${ejercicio}-12-31`, 13] : [`${ejercicio + 1}-01-01`, 1];
  const anio = Number(fecha.slice(0, 4));
  await sinDisparadores(
    `insert into contabilidad.periodos (empresa_id, ejercicio, mes, desde, hasta)
     values ('${empresaId}', ${anio}, ${mes}, '${fecha}', '${fecha}') on conflict do nothing;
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
