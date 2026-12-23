/**
 * CT-ORI-d: al devolver a la bandeja una línea que estaba descartada cuando se armó la apertura se avisa que su costo no
 * quedó en la puente; sin la apertura armada, descartada después de armarla o sin Contabilidad, no hay aviso. Las
 * pruebas van en orden y comparten la empresa: la primera corre antes de armar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  armar,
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
  'Esta línea estaba descartada cuando se armó la apertura de la contabilidad, por eso su costo no está en la puente ' +
  'de compras de activos. Si la capitaliza, pida al contador que lo revise.';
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
  const lineas = {} as Record<'antes' | 'diciembre' | 'enero' | 'conEfecto' | 'apagada', string>;

  it('sin la apertura armada no avisa: al armarla, la línea entra', async () => {
    const { lineaId } = await comprar(p);
    await descartar(p, lineaId, DICIEMBRE);

    expect(await avisosAlDevolver(lineaId)).toEqual([]);
  });

  it('avisa de lo que estaba descartado al armar, en diciembre o en enero, y queda en la auditoría', async () => {
    lineas.diciembre = (await comprar(p)).lineaId;
    await descartar(p, lineas.diciembre, DICIEMBRE);
    lineas.enero = (await comprar(p)).lineaId;
    await descartar(p, lineas.enero);
    lineas.conEfecto = (await comprar(p, { fecha: HOY })).lineaId;
    await descartar(p, lineas.conEfecto);
    lineas.apagada = (await comprar(p)).lineaId;
    await descartar(p, lineas.apagada, DICIEMBRE);
    exigir(await armar(p));

    expect(await avisosAlDevolver(lineas.diciembre)).toEqual([AVISO]);
    expect(await avisosAlDevolver(lineas.enero)).toEqual([AVISO]);
    const acciones = await comoPropietario<{ accion: string }>(
      `select accion from core.auditoria where recurso = 'activos-fijos.bandeja' and registro_id = $1 order by creado_en`,
      [lineas.diciembre],
    );
    expect(acciones.map((fila) => fila.accion)).toEqual(['descartar', 'devolver']);
  });

  it('no avisa si se descartó después de armar la apertura', async () => {
    await descartar(p, lineas.diciembre);

    expect(await avisosAlDevolver(lineas.diciembre)).toEqual([]);
  });

  it('no avisa de un documento con efecto desde el inicio', async () => {
    expect(await avisosAlDevolver(lineas.conEfecto)).toEqual([]);
  });

  it('con Contabilidad apagada no avisa', async () => {
    const modulo = `/api/plataforma/cuentas/${p.e.cuenta.cuentaId}/modulos/contabilidad`;
    exigir(await entorno.soporte.delete(modulo));

    expect(await avisosAlDevolver(lineas.apagada)).toEqual([]);
  });
});
