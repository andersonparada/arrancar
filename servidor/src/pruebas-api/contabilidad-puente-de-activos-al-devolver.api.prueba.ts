/**
 * CT-ORI-d: al devolver a la bandeja una línea descartada antes del inicio contable se avisa que su costo no quedó en la
 * puente; sin Contabilidad, después del inicio, o devuelta antes de él, no hay aviso.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  comprar,
  descartar,
  devolver,
  DICIEMBRE,
  exigir,
  prepararPuente,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';

const AVISO =
  'Esta línea se descartó antes del inicio de la contabilidad, por eso su costo no está en la puente de compras de ' +
  'activos. Si la capitaliza, pida al contador que lo revise.';
const entorno = usarEntornoApi();
let p: EmpresaDePuente;

beforeAll(async () => {
  instalarDestinoFalso();
  p = await prepararPuente(entorno, 'puentedevolver');
});

async function avisosAlDevolver(lineaId: string, instante?: string): Promise<string[]> {
  const respuesta = await devolver(p, lineaId, instante);
  exigir(respuesta);
  expect(respuesta.cuerpo.lineaId).toBe(lineaId);
  return respuesta.cuerpo.avisos;
}

describe('devolver una línea descartada', () => {
  it('avisa si se descartó antes del inicio y queda en la auditoría', async () => {
    const { lineaId } = await comprar(p);
    await descartar(p, lineaId, DICIEMBRE);

    expect(await avisosAlDevolver(lineaId)).toEqual([AVISO]);
    const acciones = await comoPropietario<{ accion: string }>(
      `select accion from core.auditoria where recurso = 'activos-fijos.bandeja' and registro_id = $1 order by creado_en`,
      [lineaId],
    );
    expect(acciones.map((fila) => fila.accion)).toEqual(['descartar', 'devolver']);
  });

  it('no avisa si se descartó después del inicio ni si se devuelve antes de él', async () => {
    const despues = await comprar(p);
    await descartar(p, despues.lineaId);
    const antes = await comprar(p);
    await descartar(p, antes.lineaId, DICIEMBRE);

    expect(await avisosAlDevolver(despues.lineaId)).toEqual([]);
    expect(await avisosAlDevolver(antes.lineaId, DICIEMBRE)).toEqual([]);
  });

  it('no avisa de un documento con efecto desde el inicio', async () => {
    const { lineaId } = await comprar(p, { fecha: HOY });
    await descartar(p, lineaId, DICIEMBRE);

    expect(await avisosAlDevolver(lineaId)).toEqual([]);
  });

  it('con Contabilidad apagada no avisa', async () => {
    const { lineaId } = await comprar(p);
    await descartar(p, lineaId, DICIEMBRE);
    const modulo = `/api/plataforma/cuentas/${p.e.cuenta.cuentaId}/modulos/contabilidad`;
    exigir(await entorno.soporte.delete(modulo));

    expect(await avisosAlDevolver(lineaId)).toEqual([]);
  });
});
