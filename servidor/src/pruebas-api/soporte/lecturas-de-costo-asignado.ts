import { expect } from 'vitest';
import { comoPropietario } from './consultas-de-propietario.js';
import { propietarioDe } from './escenario-de-asignaciones.js';
import { deMes } from './escenario-de-cierre-mensual.js';
import { RUTA_DE_HECHOS, RUTA_DE_PARTIDAS } from './escenario-de-hechos-api.js';
import type { EscenarioDeCostoAsignado } from './escenario-de-costo-asignado.js';

/** El asiento vigente de la asignación: `[código, debe, haber]` por línea, o `[]` si aún no tiene partida. */
export async function asientoDe(
  e: EscenarioDeCostoAsignado,
  asignacionId: string,
  opciones: { conReversas?: boolean } = {},
) {
  const propietario = propietarioDe(e.base);
  const lista = await propietario.get(
    `${RUTA_DE_PARTIDAS}?origenModulo=cultivos.asignaciones&origenDocumentoId=${asignacionId}`,
  );
  const vigentes = (lista.cuerpo.elementos as Array<{ id: string; estado: string; reversaDeId: string | null }>)
    .filter((partida) => partida.estado === 'contabilizada')
    .filter((partida) => opciones.conReversas || partida.reversaDeId === null);
  const asientos = [];
  for (const { id } of vigentes) {
    const ficha = (await propietario.get(`${RUTA_DE_PARTIDAS}/${id}`)).cuerpo;
    asientos.push(...(ficha.lineas as Array<{ cuentaCodigo: string; debe: string; haber: string }>));
  }
  return asientos.map((l) => [l.cuentaCodigo, l.debe, l.haber]);
}

/** El hecho de la asignación (`estado` y `errorCodigo`), tal como lo ve Contabilidad. */
export async function hechoDe(asignacionId: string) {
  const [fila] = await comoPropietario<{ estado: string; error_codigo: string | null }>(
    `select h.estado, h.error_codigo from contabilidad.hechos h
       join core.registro_de_eventos r on r.id = h.evento_id
      where r.nombre = 'cultivos.costo_asignado' and r.datos->>'asignacionId' = $1`,
    [asignacionId],
  );
  return fila ?? null;
}

/** Cierra los meses del 2025 hasta `hastaMes`, en orden. */
export async function cerrarMesesDe2025(e: EscenarioDeCostoAsignado, desde: number, hasta: number): Promise<void> {
  const propietario = propietarioDe(e.base);
  for (let mes = desde; mes <= hasta; mes += 1) {
    const revision = await propietario.post(`${deMes(mes, 2025)}/revision`);
    expect(revision.estado, JSON.stringify(revision.cuerpo)).toBe(200);
    const cierre = await propietario.post(`${deMes(mes, 2025)}/cerrar`, {
      ...{ huella: revision.cuerpo.huella, motivo: 'Prueba' },
    });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
  }
}

/** Lo que el asiento de la asignación deja por cuenta (Debe menos Haber, en centavos), con reversas y partidas nuevas sumadas. */
export async function netoDe(e: EscenarioDeCostoAsignado, asignacionId: string): Promise<Record<string, number>> {
  const neto: Record<string, number> = {};
  for (const [codigo, debe, haber] of await asientoDe(e, asignacionId, { conReversas: true })) {
    neto[codigo!] = (neto[codigo!] ?? 0) + Math.round((Number(debe) - Number(haber)) * 100);
  }
  return Object.fromEntries(Object.entries(neto).filter(([, centavos]) => centavos !== 0));
}

/**
 * Bancos hoy no deja corregir un movimiento con costos asignados (`movimiento_con_asignaciones`), así que la corrección
 * entra al registro como el evento `bancos.movimiento_corregido` (lo que Bancos publicaría) y se reprocesa.
 */
export async function corregirLaFechaDelMovimiento(
  e: EscenarioDeCostoAsignado,
  datos: { movimientoId: string; fecha: string },
): Promise<void> {
  const { cuentaId, empresaId } = e.base.siembras.cuenta;
  const [registro] = await comoPropietario<{ datos: Record<string, unknown> }>(
    `select datos from core.registro_de_eventos
      where nombre = 'bancos.movimiento_registrado' and datos->>'movimientoId' = $1`,
    [datos.movimientoId],
  );
  const corregido = { empresaId, movimientoId: datos.movimientoId, antes: registro!.datos };
  await comoPropietario(
    `insert into core.registro_de_eventos (id, cuenta_id, empresa_id, nombre, version, datos, ocurrido_en)
     values (gen_random_uuid(), $1, $2, 'bancos.movimiento_corregido', 1, $3::jsonb, now())`,
    [cuentaId, empresaId, JSON.stringify({ ...corregido, despues: { ...registro!.datos, fecha: datos.fecha } })],
  );
  const reproceso = await propietarioDe(e.base).post(`${RUTA_DE_HECHOS}/reprocesar`, {});
  expect(reproceso.estado, JSON.stringify(reproceso.cuerpo)).toBe(200);
}
