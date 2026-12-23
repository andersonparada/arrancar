/**
 * CT-ORI-g, «Posponer el inicio de la empresa»: no se mueve la fecha de inicio más allá del día en que una nota de crédito
 * sin marca se aplicó a un activo. Con la base real; cada caso anula lo que aplicó.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias, HOY, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  asignacionNueva,
  capitalizar,
  lineaDeActivo,
  prepararBandeja,
  registrarDocumento,
  RUTA_ACTIVOS,
  type EscenarioDeBandeja,
} from './soporte/escenario-de-bandeja-de-activos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeBandeja;

beforeAll(async () => {
  instalarDestinoFalso();
  e = await prepararBandeja(entorno, 'notaseinicio');
});

const ponerInicio = (fechaDeInicio: string) =>
  e.cuenta.propietario.put(`/api/empresas/${e.cuenta.empresaId}/carga-inicial`, { fechaDeInicio });

const exigir = (respuesta: { estado: number; cuerpo: unknown }, estado = 200) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

/** Una factura de hoy capitalizada en un activo nuevo y su nota sin marca, lista para aplicar. */
async function facturaConNota(tipoDeRegistro?: 'bien_de_control') {
  const fechas = { fechaEmision: HOY, fechaRecepcion: HOY };
  const factura = await registrarDocumento(e, { ...fechas, lineas: [lineaDeActivo(e, '11200.00')] });
  const extra = tipoDeRegistro ? { tipoDeRegistro } : {};
  const nuevo = asignacionNueva(e, { lineaId: factura.lineaIds[0]!, monto: '10000.00', ...extra });
  const creado = await capitalizar(e, [nuevo]);
  exigir(creado, 201);
  const nota = await registrarDocumento(e, {
    ...{ ...fechas, tipo: 'nota_de_credito', serie: 'N', documentoAfectadoId: factura.documentoId },
    lineas: [lineaDeActivo(e, '1120.00', { esActivoFijo: false })],
  });
  return { activoId: creado.cuerpo.activos[0].id as string, notaId: nota.lineaIds[0]! };
}

/** Deja el costo de la línea como aplicado hace `dias` (la marca de tiempo la pone PostgreSQL). */
const aplicadoHace = (dias: number, lineaId: string) =>
  comoPropietario('update activos_fijos.costos set creado_en = $2 where linea_de_documento_id = $1', [
    lineaId,
    `${haceDias(dias)}T18:00:00Z`,
  ]);

async function aplicar(activoId: string, lineaId: string, dias: number) {
  const respuesta = await capitalizar(e, [{ lineaId, monto: '-1000.00', activoId }]);
  exigir(respuesta, 201);
  await aplicadoHace(dias, lineaId);
}

async function anular(lineaId: string): Promise<void> {
  const [costo] = await comoPropietario<{ id: string }>(
    `select id from activos_fijos.costos where linea_de_documento_id = $1 and estado = 'vigente'`,
    [lineaId],
  );
  exigir(await e.cuenta.propietario.post(`/api/activos-fijos/costos/${costo!.id}/anular`, { motivo: 'Mal' }));
}

const RECHAZO = {
  codigo: 'activos_con_fecha_fuera_de_la_carga',
  message: expect.stringContaining(
    'Hay 1 nota de crédito aplicada a activos antes de esa fecha. Anule su aplicación, cambie la fecha y aplíquela ' +
      'otra vez a partir de ese día.',
  ),
};

describe('mover la fecha de inicio de la empresa con notas sin marca aplicadas', () => {
  it('al ponerla por primera vez se rechaza si la nota quedaría aplicada antes; al anularla se permite', async () => {
    const { activoId, notaId } = await facturaConNota();
    await aplicar(activoId, notaId, 2);

    expect((await ponerInicio(HOY)).cuerpo.error).toMatchObject({
      codigo: RECHAZO.codigo,
      mensaje: RECHAZO.message,
    });

    await anular(notaId);
    exigir(await ponerInicio(haceDias(20)));
  });

  it('posponerla más allá del día en que se aplicó se rechaza; hasta ese día se permite', async () => {
    const { activoId, notaId } = await facturaConNota();
    await aplicar(activoId, notaId, 2);

    exigir(await ponerInicio(haceDias(2)));
    const rechazo = await ponerInicio(haceDias(1));

    expect(rechazo.cuerpo.error).toMatchObject({ mensaje: RECHAZO.message });
    await anular(notaId);
    exigir(await ponerInicio(haceDias(1)));
    exigir(await ponerInicio(haceDias(20)));
  });

  it('pasado el costo a otra obra, cuenta el día en que se aplicó la primera vez', async () => {
    const { activoId, notaId } = await facturaConNota();
    const otra = await facturaConNota();
    await aplicar(activoId, notaId, 3);
    const [costo] = await comoPropietario<{ id: string }>(
      'select id from activos_fijos.costos where linea_de_documento_id = $1',
      [notaId],
    );
    const pasada = await e.cuenta.propietario.post(`/api/activos-fijos/costos/${costo!.id}/reclasificar`, {
      activoDestinoId: otra.activoId,
      motivo: 'Era de la otra obra',
    });
    exigir(pasada);

    // El costo nuevo es de hoy; rige el de la raíz, de hace 3 días.
    expect((await ponerInicio(haceDias(2))).cuerpo.error).toMatchObject({ mensaje: RECHAZO.message });
    await anular(notaId);
    exigir(await ponerInicio(haceDias(2)));
    exigir(await ponerInicio(haceDias(20)));
  });

  it('en una mejora cuenta su fecha y no el día en que se registró', async () => {
    const { activoId, notaId } = await facturaConNota();
    await comoPropietario(
      `update libro_de_compras.documentos d set fecha_emision = $2
      from libro_de_compras.lineas_de_documento l where l.documento_id = d.id and l.id = $1`,
      [notaId, haceDias(10)],
    );
    const uso = { fechaDeInicioDeUso: HOY };
    exigir(await e.cuenta.propietario.post(`${RUTA_ACTIVOS}/${activoId}/poner-en-uso`, uso));
    const mejora = await e.cuenta.propietario.post('/api/activos-fijos/mejoras', {
      ...{ activoId, clase: 'costo_posterior', fecha: HOY, descripcion: 'Rebaja', costosManuales: [] },
      lineas: [{ lineaId: notaId, monto: '-1000.00' }],
    });
    exigir(mejora, 201);
    await comoPropietario('update activos_fijos.mejoras set fecha = $2 where id = $1', [mejora.cuerpo.id, haceDias(4)]);

    expect((await ponerInicio(haceDias(3))).cuerpo.error).toMatchObject({ codigo: RECHAZO.codigo });
    exigir(await ponerInicio(haceDias(4)));
    exigir(await e.cuenta.propietario.post(`/api/activos-fijos/mejoras/${mejora.cuerpo.id}/anular`, { motivo: 'Mal' }));
    exigir(await ponerInicio(haceDias(20)));
  });

  it('no cuentan la nota con marca ni la que fue a un bien de control', async () => {
    const control = await facturaConNota('bien_de_control');
    await aplicar(control.activoId, control.notaId, 3);
    const marcada = await facturaConNota();
    await comoPropietario('update libro_de_compras.lineas_de_documento set es_activo_fijo = true where id = $1', [
      marcada.notaId,
    ]);
    await aplicar(marcada.activoId, marcada.notaId, 3);

    exigir(await ponerInicio(haceDias(1)));
    exigir(await ponerInicio(haceDias(20)));
  });
});
