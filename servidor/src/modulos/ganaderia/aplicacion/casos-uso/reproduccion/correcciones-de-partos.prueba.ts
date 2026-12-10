import { beforeEach, describe, expect, it } from 'vitest';
import { diagnostico, escenario, operador, parto } from '../../../pruebas/escenario-de-reproduccion.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';

let e: Awaited<ReturnType<typeof escenario>>;

const cria = (arete: string) => [{ sexo: 'hembra' as const, arete, nombre: null, pesoAlNacerKg: null }];

beforeEach(async () => {
  e = await escenario();
});

describe('anular un parto que cerró una lactancia', () => {
  it('reabre la lactancia que el parto había cerrado', async () => {
    await e.parto.ejecutar(operador, parto(e.vaca, { fecha: '2026-09-03', crias: cria('C-1') }));
    const { parto: segundo } = await e.parto.ejecutar(
      operador,
      parto(e.vaca, { fecha: '2026-09-20', crias: cria('C-2') }),
    );

    await e.anular.ejecutar(operador, { partoId: segundo.id, solicitud: { motivo: 'Se capturó por error' } });

    const vigente = await e.lactancias.vigenteDe(e.vaca);
    expect(vigente).toMatchObject({ desde: '2026-09-03', hasta: null, motivoDeCierre: null });
    await expect(e.secar.ejecutar(operador, e.vaca, { fecha: '2026-09-25' })).resolves.toMatchObject({
      motivoDeCierre: 'secado',
    });
  });

  it('si hay un parto posterior, la anterior hereda el cierre de la borrada y no se traslapa', async () => {
    await e.parto.ejecutar(operador, parto(e.vaca, { fecha: '2026-09-03', crias: cria('C-0') }));
    const { parto: medio } = await e.parto.ejecutar(
      operador,
      parto(e.vaca, { fecha: '2026-09-12', crias: cria('C-1') }),
    );
    await e.parto.ejecutar(operador, parto(e.vaca, { fecha: '2026-09-25', crias: cria('C-2') }));

    await e.anular.ejecutar(operador, { partoId: medio.id, solicitud: { motivo: 'Se capturó por error' } });

    expect(await e.lactancias.vigenteDe(e.vaca)).toMatchObject({ desde: '2026-09-25', hasta: null });
    const anterior = await e.lactancias.ultimaDe(e.vaca);
    expect(anterior?.desde).toBe('2026-09-25');
  });

  it('si la lactancia del parto anulado estaba secada, la anterior hereda el secado', async () => {
    await e.parto.ejecutar(operador, parto(e.vaca, { fecha: '2026-09-03', crias: cria('C-0') }));
    const { parto: ultimo } = await e.parto.ejecutar(
      operador,
      parto(e.vaca, { fecha: '2026-09-12', crias: cria('C-1') }),
    );
    await e.secar.ejecutar(operador, e.vaca, { fecha: '2026-09-28' });

    await e.anular.ejecutar(operador, { partoId: ultimo.id, solicitud: { motivo: 'Se capturó por error' } });

    expect(await e.lactancias.vigenteDe(e.vaca)).toBeNull();
    expect(await e.lactancias.ultimaDe(e.vaca)).toMatchObject({
      desde: '2026-09-03',
      hasta: '2026-09-28',
      motivoDeCierre: 'secado',
    });
  });
});

describe('los eventos de las crías de un parto', () => {
  it('llevan el partoId al nacer y al anular el parto', async () => {
    const { parto: registrado } = await e.parto.ejecutar(operador, parto(e.vaca));

    await e.anular.ejecutar(operador, { partoId: registrado.id, solicitud: { motivo: 'Se capturó por error' } });

    const { publicados } = e.dependencias.hato.publicadorDeEventos as unknown as {
      publicados: Array<{ nombre: string; datos: { partoId?: string } }>;
    };
    const delParto = (nombre: string) => publicados.filter((p) => p.nombre === nombre).map((p) => p.datos.partoId);
    expect(delParto('ganaderia.animales_dados_de_alta')).toContain(registrado.id);
    expect(delParto('ganaderia.alta_anulada')).toEqual([registrado.id]);
  });
});

describe('registrar un parto con clave de captura', () => {
  const clave = '3f0f6f64-8a34-4b4e-9c52-3a8f1c2d9e12';

  it('repetir la solicitud devuelve el parto con sus crías y no crea más', async () => {
    const primero = await e.parto.ejecutar(operador, parto(e.vaca, { claveDeCaptura: clave }));
    const segundo = await e.parto.ejecutar(operador, parto(e.vaca, { claveDeCaptura: clave }));

    expect(primero.repetido).toBe(false);
    expect(segundo.repetido).toBe(true);
    expect(segundo.parto.id).toBe(primero.parto.id);
    expect(segundo.crias.map((c) => c.id)).toEqual(primero.crias.map((c) => c.id));
    expect(segundo.lactanciaAbierta).toBe(true);
  });

  it('la misma clave con otro contenido es un conflicto', async () => {
    await e.parto.ejecutar(operador, parto(e.vaca, { claveDeCaptura: clave }));

    await expect(
      e.parto.ejecutar(operador, parto(e.vaca, { claveDeCaptura: clave, fecha: '2026-09-11' })),
    ).rejects.toThrow(ClaveDeCapturaReutilizada);
  });
});

describe('la fecha probable de parto de la ficha', () => {
  it('un diagnóstico anterior al último parto ya no cuenta', async () => {
    await e.diagnostico.ejecutar(operador, diagnostico(e.vaca, { fecha: '2026-09-02' }));
    await e.parto.ejecutar(operador, parto(e.vaca, { fecha: '2026-09-10' }));
    await e.secar.ejecutar(operador, e.vaca, { fecha: '2026-09-25' });

    const ficha = await e.ficha.ejecutar(operador, e.vaca);

    expect(ficha.estado).toBe('seca');
    expect(ficha.fechaProbableDeParto).toBeNull();
  });
});
