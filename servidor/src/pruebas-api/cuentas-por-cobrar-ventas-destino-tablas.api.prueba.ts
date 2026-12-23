/**
 * VCJ-4j: los cuatro `check` del destino de la mercadería y el relleno de su migración desde la auditoría, con cada
 * respuesta posible. El relleno corre una sola vez sobre datos reales.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { P, prepararVentas, VENTAS, ventaDe, type EscenarioDeVentas } from './ventas-y-cobros.soporte.js';
import { autorizarVenta } from './ventas-y-cobros.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDeVentas;

beforeAll(async () => {
  e = await prepararVentas(entorno, 'Destinos');
});

async function venta(anulada: boolean): Promise<string> {
  const creada = (await e.vendedor.post(VENTAS, ventaDe(e))).cuerpo;
  if (!anulada) return creada.id as string;
  const autorizacionId = await autorizarVenta(e, {
    accion: 'anular_venta',
    referencia: creada.id,
    montoEnCentavos: 5000,
  });
  const respuesta = await e.vendedor.post(`${VENTAS}/${creada.id}/anular`, { motivo: 'Mal', autorizacionId });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return creada.id as string;
}

const guardar = (id: string, destino: string | null, causa: string | null) =>
  comoPropietario(
    'update cuentas_por_cobrar.ventas set destino_de_la_mercaderia = $2, causa_del_destino = $3 where id = $1',
    [id, destino, causa],
  );

describe('los check del destino', () => {
  it('aceptan las respuestas válidas y rechazan lo demás con su nombre', async () => {
    const id = await venta(true);
    const vigente = await venta(false);

    await guardar(id, 'merma', 'robo_o_hurto');
    await guardar(id, 'salida_especial', 'muestra');
    await guardar(id, 'volvio', null);

    await expect(guardar(id, 'perdida', null)).rejects.toThrow('ventas_destino_de_la_mercaderia_valido');
    await expect(guardar(vigente, 'volvio', null)).rejects.toThrow('ventas_destino_solo_en_anulada');
    await expect(guardar(id, 'merma', null)).rejects.toThrow('ventas_causa_segun_el_destino');
    await expect(guardar(id, 'volvio', 'donacion')).rejects.toThrow('ventas_causa_segun_el_destino');
    await expect(guardar(id, 'merma', 'donacion')).rejects.toThrow('ventas_causa_valida_para_el_destino');
    await expect(guardar(id, 'salida_especial', 'robo_o_hurto')).rejects.toThrow('ventas_causa_valida_para_el_destino');
  });
});

/** El `update` del relleno, tal como está en el archivo real de la migración. */
function relleno(): string {
  const carpeta = fileURLToPath(new URL(`../modulos/${P}/migraciones/`, import.meta.url));
  const archivo = readdirSync(carpeta).find((nombre) => nombre.endsWith('_vcj_4j_destino_de_la_mercaderia.sql'))!;
  const sentencias = readFileSync(`${carpeta}${archivo}`, 'utf8').split('--> statement-breakpoint');
  return sentencias.find((sentencia) => sentencia.includes('WITH respuesta'))!;
}

const anotarEnLaAuditoria = (id: string, mercaderia: object) =>
  comoPropietario(
    `insert into core.auditoria (cuenta_id, empresa_id, recurso, registro_id, accion, anterior, creado_en)
     values ($1, $2, 'cuentas-por-cobrar.ventas', $3, 'anular', $4, now() + interval '1 second')`,
    [e.cuenta.cuentaId, e.cuenta.empresaId, id, JSON.stringify({ mercaderia })],
  );

describe('el relleno desde la auditoría', () => {
  it.each([
    [{ volvio: true, causa: null }, 'volvio', null],
    [{ volvio: false, causa: 'error_de_registro' }, 'error_de_registro', null],
    [{ volvio: false, causa: 'merma', causaConcreta: 'caso_fortuito' }, 'merma', 'caso_fortuito'],
    [{ volvio: false, causa: 'merma' }, 'merma', 'sin_causa_exceptuada'],
    [
      { volvio: false, causa: 'salida_especial', causaConcreta: 'retiro_del_dueno' },
      'salida_especial',
      'retiro_del_dueno',
    ],
    [{ volvio: false, causa: 'salida_especial' }, null, null],
  ])('%j queda como %s, %s', async (mercaderia, destino, causa) => {
    const id = await venta(true);
    await anotarEnLaAuditoria(id, mercaderia);

    await comoPropietario(relleno(), []);

    const [fila] = await comoPropietario<{ destino: string | null; causa: string | null }>(
      `select destino_de_la_mercaderia as destino, causa_del_destino as causa
         from cuentas_por_cobrar.ventas where id = $1`,
      [id],
    );
    expect(fila).toEqual({ destino, causa });
  });
});
