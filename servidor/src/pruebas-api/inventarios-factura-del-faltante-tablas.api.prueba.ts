/** Lo que la base garantiza del soporte y la factura del faltante (INV-SF), y los rellenos de su migración. */
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  aprobarAjuste,
  prepararAjustes,
  registrarAjuste,
  type EscenarioDeAjustesApi,
} from './soporte/escenario-de-ajustes.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let a: EscenarioDeAjustesApi;
let lineaId: string;
let archivoId: string;

const rechaza = (promesa: Promise<unknown>, restriccion: string) => expect(promesa).rejects.toThrow(restriccion);

const cambiarLinea = (asignaciones: string, id = lineaId) =>
  comoPropietario(`update inventarios.lineas_de_ajuste set ${asignaciones} where id = $1`, [id]);

async function faltanteAprobado(causa: string): Promise<string> {
  const registrado = await registrarAjuste(a.e.cuenta.propietario, {
    bodegaId: a.e.bodegaId,
    fecha: '2026-03-05',
    lineas: [{ articuloId: a.e.articuloId, cantidad: '-1', causa }],
  });
  const aprobado = await aprobarAjuste(a.aprobador, registrado.cuerpo.id);
  expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
  return registrado.cuerpo.lineas[0].id as string;
}

beforeAll(async () => {
  a = await prepararAjustes(entorno, 'facturatablas');
  lineaId = await faltanteAprobado('sin_causa_exceptuada');
  const [fila] = await comoPropietario<{ id: string }>(
    `insert into core.archivos (empresa_id, clase, recurso_dueno, nombre_original, tipo_mime, tamano_bytes, sha256, sha256_recibido, ruta_original)
     values ($1, 'documento', 'inventarios.ajustes', 'acta.pdf', 'application/pdf', 10, repeat('a', 64), repeat('b', 64), 'pruebas/acta-inv-sf.pdf')
     returning id`,
    [a.e.cuenta.empresaId],
  );
  archivoId = fila!.id;
});

describe('restricciones de la línea', () => {
  it('un faltante aprobado dice si tiene soporte, y concuerda con sus datos', async () => {
    await rechaza(cambiarLinea('con_soporte = null'), 'lineas_de_ajuste_soporte_al_aprobar');
    await rechaza(cambiarLinea('con_soporte = true'), 'lineas_de_ajuste_soporte_segun_sus_datos');
    await rechaza(cambiarLinea(`soporte_fecha = '2026-03-04'`), 'lineas_de_ajuste_soporte_fecha');
    await rechaza(cambiarLinea('origen_con_soporte = true'), 'origen_con_soporte');
  });

  it('la marca no se quita y la causa no cambia después de aprobar', async () => {
    await rechaza(cambiarLinea('requiere_factura = false'), 'requiere_factura');
    await rechaza(cambiarLinea(`causa = 'robo_o_hurto'`), 'causa');
  });

  it('la factura anotada lleva número y autorización, y quién respondió', async () => {
    const resuelta = `factura_resuelta_en = now(), factura_resuelta_por = gen_random_uuid()`;

    await rechaza(cambiarLinea(`factura_resolucion = 'otra', ${resuelta}`), 'lineas_de_ajuste_factura_resolucion');
    await rechaza(cambiarLinea(`factura_resolucion = 'facturado', ${resuelta}`), 'lineas_de_ajuste_factura_anotada');
    await rechaza(cambiarLinea(`serie_fel = 'A'`), 'lineas_de_ajuste_factura_anotada');
    await rechaza(
      cambiarLinea(`factura_resolucion = 'facturado', numero_fel = '1', autorizacion_fel = gen_random_uuid()`),
      'lineas_de_ajuste_factura_resuelta',
    );
  });

  it('«No se factura» lleva motivo y una razón que se sostiene', async () => {
    const base = `factura_resolucion = 'no_se_factura', factura_resuelta_en = now(), factura_resuelta_por = gen_random_uuid()`;

    await rechaza(cambiarLinea(base), 'lineas_de_ajuste_sin_factura_con_motivo');
    await rechaza(
      cambiarLinea(`${base}, motivo_sin_factura = 'x', sin_factura_por = 'causa_exceptuada'`),
      'lineas_de_ajuste_sin_factura_admitida',
    );
    await rechaza(
      cambiarLinea(`${base}, motivo_sin_factura = '  ', sin_factura_por = 'sin_costo'`),
      'lineas_de_ajuste_motivo_sin_factura_largo',
    );
  });
});

describe('archivos desligados', () => {
  it('la aplicación solo los agrega y el archivo no se puede borrar', async () => {
    await comoPropietario(
      `insert into inventarios.archivos_desligados (empresa_id, archivo_id, linea_de_ajuste_id) values ($1, $2, $3)`,
      [a.e.cuenta.empresaId, archivoId, lineaId],
    );
    const [privilegios] = await comoPropietario<{ cambia: boolean; borra: boolean; agrega: boolean }>(
      `select has_table_privilege('arrancar_app', 'inventarios.archivos_desligados', 'update') as cambia,
              has_table_privilege('arrancar_app', 'inventarios.archivos_desligados', 'delete') as borra,
              has_table_privilege('arrancar_app', 'inventarios.archivos_desligados', 'insert') as agrega`,
      [],
    );

    expect(privilegios).toEqual({ cambia: false, borra: false, agrega: true });
    await rechaza(
      comoPropietario('delete from core.archivos where id = $1', [archivoId]),
      'archivos_desligados_archivo_fk',
    );
  });

  it('otra empresa no ve sus filas', async () => {
    const otra = await darDeAltaCuenta(entorno, {
      nombre: 'Ajena desligados',
      usuario: 'propietarioajenadesligados',
      modulos: ['terceros', 'inventarios'],
    });
    const vistas = (empresaId: string, cuentaId: string) =>
      comoAplicacion(
        { empresaId, cuentaId },
        { sql: 'select 1 from inventarios.archivos_desligados where archivo_id = $1', parametros: [archivoId] },
      );

    expect(await vistas(a.e.cuenta.empresaId, a.e.cuenta.cuentaId)).toHaveLength(1);
    expect(await vistas(otra.empresaId, otra.cuentaId)).toEqual([]);
  });
});

/** Las sentencias de datos de la migración, para correrlas sobre filas como las de antes. */
function sentenciasDeLaMigracion(inicio: string): string {
  const carpeta = new URL('../modulos/inventarios/migraciones/', import.meta.url);
  const archivo = readdirSync(carpeta).find((nombre) => nombre.includes('inv_sf_soporte'))!;
  const sql = readFileSync(new URL(archivo, carpeta), 'utf8');
  const parte = sql.split('--> statement-breakpoint').find((sentencia) => sentencia.includes(inicio))!;
  return parte.slice(parte.indexOf(inicio));
}

describe('rellenos de la migración', () => {
  it('dice si tenían soporte los faltantes aprobados que no lo decían, y no toca lo demás', async () => {
    const [ajuste] = await comoPropietario<{ ajuste_id: string; articulo_id: string }>(
      'select ajuste_id, articulo_id from inventarios.lineas_de_ajuste where id = $1',
      [await faltanteAprobado('sin_causa_exceptuada')],
    );
    const esperando = await registrarAjuste(a.e.cuenta.propietario, {
      bodegaId: a.e.bodegaId,
      fecha: '2026-03-05',
      lineas: [{ articuloId: a.e.articuloId, cantidad: '-1' }],
    });
    // Como quedaron antes de CT-INV: sin movimiento y sin decir si tienen soporte.
    const antigua = async (orden: number, cantidad: number, conActa: boolean) => {
      const [fila] = await comoPropietario<{ id: string }>(
        `insert into inventarios.lineas_de_ajuste
           (empresa_id, ajuste_id, orden, articulo_id, cantidad, causa, soporte_numero, soporte_archivo_id)
         values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
        [
          a.e.cuenta.empresaId,
          ajuste!.ajuste_id,
          orden,
          ajuste!.articulo_id,
          cantidad,
          cantidad < 0 ? 'robo_o_hurto' : 'sobrante',
          conActa ? 'A-9' : null,
          conActa ? archivoId : null,
        ],
      );
      return fila!.id;
    };
    const ids = [await antigua(3, -1, false), await antigua(4, -1, true), await antigua(5, 1, false)];
    ids.push(esperando.cuerpo.lineas[0].id as string);

    await comoPropietario(sentenciasDeLaMigracion('UPDATE inventarios.lineas_de_ajuste l'), []);

    const filas = await comoPropietario<{ id: string; con_soporte: boolean | null }>(
      'select id, con_soporte from inventarios.lineas_de_ajuste where id = any($1)',
      [ids],
    );
    expect(ids.map((id) => filas.find((fila) => fila.id === id)!.con_soporte)).toEqual([false, true, null, null]);
  });

  it('anota el soporte del faltante que corrigió cada error de registro, y el mismo día queda en sí', async () => {
    const faltante = await faltanteAprobado('sin_causa_exceptuada');
    await cambiarLinea(
      `soporte_numero = 'A-1', soporte_archivo_id = '${archivoId}', con_soporte = true, soporte_completado_el = current_date + 1`,
      faltante,
    );
    const [ajuste] = await comoPropietario<{ ajuste_id: string; movimiento_id: string; articulo_id: string }>(
      'select ajuste_id, movimiento_id, articulo_id from inventarios.lineas_de_ajuste where id = $1',
      [faltante],
    );
    const [error] = await comoPropietario<{ id: string }>(
      `insert into inventarios.lineas_de_ajuste (empresa_id, ajuste_id, orden, articulo_id, cantidad, causa, movimiento_de_origen_id)
       values ($1, $2, 2, $3, 1, 'error_de_registro', $4) returning id`,
      [a.e.cuenta.empresaId, ajuste!.ajuste_id, ajuste!.articulo_id, ajuste!.movimiento_id],
    );
    const origen = async () => {
      await comoPropietario(sentenciasDeLaMigracion('UPDATE inventarios.lineas_de_ajuste e'), []);
      const [fila] = await comoPropietario<{ origen_con_soporte: boolean }>(
        'select origen_con_soporte from inventarios.lineas_de_ajuste where id = $1',
        [error!.id],
      );
      return fila!.origen_con_soporte;
    };

    // Aprobado el error antes, el mismo día y después de completar el soporte.
    const errorAntes = await origen();
    const aprobacion = `(select (aprobado_en at time zone 'America/Guatemala')::date
                          from inventarios.ajustes a where a.id = lineas_de_ajuste.ajuste_id)`;
    await cambiarLinea(`soporte_completado_el = ${aprobacion}`, faltante);
    const mismoDia = await origen();
    await cambiarLinea(`soporte_completado_el = current_date - 1`, faltante);
    const errorDespues = await origen();

    expect([errorAntes, mismoDia, errorDespues]).toEqual([false, true, true]);
  });
});
