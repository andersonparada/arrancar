import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { AjusteNoPorAprobar } from '../../../dominio/errores-de-ajuste.js';
import { EscenarioDeAjustes } from '../../../pruebas/escenario-de-ajustes.js';

let e: EscenarioDeAjustes;
let ajusteId: string;
let lineaId: string;

beforeEach(async () => {
  e = new EscenarioDeAjustes();
  await e.registrarEntrada();
  const ajuste = await e.registrarAjuste([e.linea('-10', { causa: 'robo_o_hurto', soporteNumero: 'Denuncia 1' })]);
  ajusteId = ajuste.id;
  lineaId = ajuste.lineas[0]!.id;
});

const leer = async (flujo: AsyncIterable<Buffer>): Promise<string> => {
  const partes: Buffer[] = [];
  for await (const parte of flujo) partes.push(parte);
  return Buffer.concat(partes).toString();
};

describe('soportes de los ajustes', () => {
  it('guarda el archivo de la línea, a nombre de los ajustes, y deja la auditoría', async () => {
    const ajuste = await e.subirSoporte(ajusteId, lineaId);

    expect(ajuste.lineas[0]!.tieneArchivo).toBe(true);
    expect(e.soportes.revisiones).toBe(1);
    expect([...e.soportes.guardados.values()].map((a) => a.recursoDueno)).toEqual(['inventarios.ajustes']);
    expect(e.auditoria.acciones()).toContain('inventarios.ajustes:adjuntar');
  });

  it('al reemplazarlo borra el anterior', async () => {
    await e.subirSoporte(ajusteId, lineaId);
    const [primero] = [...e.soportes.guardados.keys()];

    await e.subirSoporte(ajusteId, lineaId);

    expect(e.soportes.guardados.has(primero!)).toBe(false);
    expect(e.soportes.guardados.size).toBe(1);
  });

  it('al reemplazarlo no borra el archivo que otra línea usa', async () => {
    await e.subirSoporte(ajusteId, lineaId);
    const [compartido] = [...e.soportes.guardados.keys()];
    const otro = await e.registrarAjuste([e.linea('-5', { causa: 'robo_o_hurto', soporteNumero: 'Denuncia 1' })]);
    e.ajustes.guardados.get(otro.id)!.lineas[0]!.soporteArchivoId = compartido!;

    await e.subirSoporte(ajusteId, lineaId);

    expect(e.soportes.guardados.has(compartido!)).toBe(true);
    expect(e.soportes.guardados.size).toBe(2);
  });

  it('el ajuste ya aprobado no admite otro archivo y ni se revisa', async () => {
    await e.aprobarAjuste(ajusteId);

    await expect(e.subirSoporte(ajusteId, lineaId)).rejects.toThrow(AjusteNoPorAprobar);
    expect(e.soportes.revisiones).toBe(0);
  });

  it('no sube a una línea que no es del ajuste', async () => {
    await expect(e.subirSoporte(ajusteId, crypto.randomUUID())).rejects.toThrow(RecursoNoEncontrado);
    expect(e.soportes.revisiones).toBe(0);
  });

  it('se abre aunque el ajuste ya esté resuelto, y sin archivo no existe', async () => {
    await expect(e.abrirSoporte(ajusteId, lineaId)).rejects.toThrow(RecursoNoEncontrado);
    await e.subirSoporte(ajusteId, lineaId);
    await e.aprobarAjuste(ajusteId);

    const abierto = await e.abrirSoporte(ajusteId, lineaId);

    expect(abierto).toMatchObject({ tipoMime: 'application/pdf', nombre: 'soporte-de-ajuste.pdf' });
    expect(await leer(abierto.contenido)).toBe('%PDF-1.7 acta');
  });
});
