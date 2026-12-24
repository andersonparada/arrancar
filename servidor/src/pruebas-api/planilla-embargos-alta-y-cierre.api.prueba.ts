/**
 * PL-EMB-1, 3a: la orden anterior a otra queda por confirmar; una sola orden sin dinero se cierra como siempre; el
 * cierre por planilla no se cree por su texto; y la anulación directa se confirma con otra persona.
 */
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { empresaParaEmbargos } from './planilla-embargos-segunda-persona.soporte.js';

const entorno = usarEntornoApi();
const codigoDe = (respuesta: { cuerpo: unknown }) => (respuesta.cuerpo as { error: { codigo: string } }).error.codigo;

describe('una sola orden sin dinero retenido', () => {
  it('se anula directo; registrar otra anterior pide alta_anterior mientras no se confirme el error', async () => {
    const base = await empresaParaEmbargos(entorno, 'Orden anterior');
    const primera = (await base.registrar()).id;
    const anulada = await base.pedir(primera, 'anular');

    const anterior = await base.registrar({ fechaDeNotificacion: '2026-01-10', expediente: '01234-2026-00002' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect((await base.ficha(primera)).estado).toBe('anulado');
    expect((await base.pendientes(anterior.id)).map((solicitud) => solicitud.tipo)).toEqual(['alta_anterior']);
    const confirmacion = await base.pedir(primera, 'confirmar-anulacion');
    expect(confirmacion.estado, JSON.stringify(confirmacion.cuerpo)).toBe(201);
    expect((await base.autorizar(confirmacion.cuerpo.id)).estado).toBe(200);
  });

  it('confirmada la anulación, la siguiente ya no la cuenta', async () => {
    const base = await empresaParaEmbargos(entorno, 'Anulada confirmada');
    const primera = (await base.registrar()).id;
    await base.pedir(primera, 'anular');
    const confirmacion = await base.pedir(primera, 'confirmar-anulacion');
    await base.autorizar(confirmacion.cuerpo.id);

    const anterior = await base.registrar({ fechaDeNotificacion: '2026-01-10' });

    expect(await base.pendientes(anterior.id)).toEqual([]);
  });

  it('confirmar lo que no está anulado se rechaza', async () => {
    const base = await empresaParaEmbargos(entorno, 'Sin anular');
    const primera = (await base.registrar()).id;

    expect(codigoDe(await base.pedir(primera, 'confirmar-anulacion'))).toBe('anulacion_sin_confirmar');
  });
});

describe('terminar lo autorizado', () => {
  it('otra persona autoriza anular y la orden queda anulada', async () => {
    const base = await empresaParaEmbargos(entorno, 'Anular autorizado');
    const primera = (await base.registrar()).id;
    await base.registrar({ expediente: '01234-2026-00002' });
    await base.pedir(primera, 'anular');
    const [solicitud] = await base.pendientes(primera);

    const autorizada = await base.autorizar(solicitud!.id);

    expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
    expect((await base.ficha(primera)).estado).toBe('anulado');
  });
});

describe('el cierre por planilla', () => {
  it('no se cree por su texto si la planilla no está aprobada o no es de la persona', async () => {
    const base = await empresaParaEmbargos(entorno, 'Cierre falso');
    const primera = (await base.registrar()).id;
    await base.registrar({ expediente: '01234-2026-00002' });

    const falso = base.escribir(
      primera,
      "estado = 'terminado', causa_del_cierre = 'planilla', cubierto_en_planilla_id = gen_random_uuid()",
    );

    await expect(falso).rejects.toThrow(/cambio_sin_autorizar/);
  });
});
