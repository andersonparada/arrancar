import { beforeEach, describe, expect, it } from 'vitest';
import {
  CriasPorPartoFueraDeRango,
  EventoSoloParaHembras,
  ServicioNoCorresponde,
} from '../../../dominio/errores-de-reproduccion.js';
import { FechaFutura } from '../../../dominio/fecha-no-futura.js';
import { altaDePrueba } from '../../../pruebas/altas-de-prueba.js';
import { diagnostico, escenario, operador, parto, servicio } from '../../../pruebas/escenario-de-reproduccion.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import { PartoYaRegistrado } from './registrar-parto.js';

let e: Awaited<ReturnType<typeof escenario>>;

beforeEach(async () => {
  e = await escenario();
});

describe('registrar un servicio', () => {
  it('guarda el servicio de la hembra', async () => {
    const { servicio: guardado, repetido } = await e.servicio.ejecutar(operador, servicio(e.vaca, { toroId: e.toro }));

    expect(repetido).toBe(false);
    expect(guardado).toMatchObject({ hembraId: e.vaca, fecha: '2026-09-02', toroId: e.toro });
    expect(e.servicios.cantidad).toBe(1);
  });

  it('el toro es propio o ajeno, no los dos', async () => {
    await expect(
      e.servicio.ejecutar(operador, servicio(e.vaca, { toroId: e.toro, toroExterno: 'Brahman 12' })),
    ).rejects.toThrow();
  });

  it('solo para hembras', async () => {
    await expect(e.servicio.ejecutar(operador, servicio(e.toro))).rejects.toThrow(EventoSoloParaHembras);
  });

  it('no admite fecha futura', async () => {
    await expect(e.servicio.ejecutar(operador, servicio(e.vaca, { fecha: '2026-12-01' }))).rejects.toThrow(FechaFutura);
  });

  it('repetir la clave de captura devuelve el mismo servicio', async () => {
    const clave = '3f0f6f64-8a34-4b4e-9c52-3a8f1c2d9e11';
    await e.servicio.ejecutar(operador, servicio(e.vaca, { claveDeCaptura: clave }));
    const segundo = await e.servicio.ejecutar(operador, servicio(e.vaca, { claveDeCaptura: clave }));

    expect(segundo.repetido).toBe(true);
    expect(e.servicios.cantidad).toBe(1);
  });

  it('la misma clave con otro contenido es un error', async () => {
    const clave = '3f0f6f64-8a34-4b4e-9c52-3a8f1c2d9e11';
    await e.servicio.ejecutar(operador, servicio(e.vaca, { claveDeCaptura: clave }));

    await expect(
      e.servicio.ejecutar(operador, servicio(e.vaca, { claveDeCaptura: clave, fecha: '2026-09-03' })),
    ).rejects.toThrow(ClaveDeCapturaReutilizada);
  });
});

describe('registrar un diagnóstico', () => {
  it('la preñada lleva fecha probable de parto según la gestación de la especie', async () => {
    const { diagnostico: guardado } = await e.diagnostico.ejecutar(operador, diagnostico(e.vaca));

    expect(guardado.fechaProbableDeParto).toBe('2027-05-01');
  });

  it('la vacía no lleva días ni fecha probable', async () => {
    const { diagnostico: guardado } = await e.diagnostico.ejecutar(
      operador,
      diagnostico(e.vaca, { resultado: 'vacia', diasDeGestacion: null }),
    );

    expect(guardado).toMatchObject({ diasDeGestacion: null, fechaProbableDeParto: null });
  });

  it('la preñada exige los días de gestación', async () => {
    await expect(e.diagnostico.ejecutar(operador, diagnostico(e.vaca, { diasDeGestacion: null }))).rejects.toThrow();
  });
});

describe('registrar un parto', () => {
  it('crea una cría con origen nacimiento, la especie y la finca de la madre', async () => {
    const resultado = await e.parto.ejecutar(operador, parto(e.vaca));

    expect(resultado.parto).toMatchObject({ madreId: e.vaca, criasVivas: 1, estado: 'vigente' });
    expect(resultado.crias).toHaveLength(1);
    const cria = resultado.crias[0]!;
    const ficha = await e.dependencias.hato.consultas.ficha(cria.id);
    expect(ficha).toMatchObject({ origen: 'nacimiento', especie: 'bovino', madreId: e.vaca, localidadId: 'finca' });
  });

  it('abre la lactancia de la vaca de leche', async () => {
    const resultado = await e.parto.ejecutar(operador, parto(e.vaca));

    expect(resultado.lactanciaAbierta).toBe(true);
    expect((await e.lactancias.vigenteDe(e.vaca))?.desde).toBe('2026-09-10');
  });

  it('un aborto no crea crías ni abre lactancia', async () => {
    const resultado = await e.parto.ejecutar(operador, parto(e.vaca, { tipo: 'aborto', crias: [] }));

    expect(resultado.crias).toEqual([]);
    expect(resultado.lactanciaAbierta).toBe(false);
  });

  it('respeta el máximo de crías por parto de la especie', async () => {
    const cria = { sexo: 'macho' as const, arete: null, nombre: null, pesoAlNacerKg: null };

    await expect(e.parto.ejecutar(operador, parto(e.vaca, { crias: [cria, cria, cria, cria, cria] }))).rejects.toThrow(
      CriasPorPartoFueraDeRango,
    );
  });

  it('un solo parto vigente por madre y día', async () => {
    await e.parto.ejecutar(operador, parto(e.vaca));

    await expect(e.parto.ejecutar(operador, parto(e.vaca, { crias: [], tipo: 'aborto' }))).rejects.toThrow(
      PartoYaRegistrado,
    );
  });

  it('el servicio ligado debe ser de la misma hembra', async () => {
    const otra = (await e.alta.ejecutar(operador, altaDePrueba('V-2'))).animal.id;
    const { servicio: ajeno } = await e.servicio.ejecutar(operador, servicio(otra));

    await expect(e.parto.ejecutar(operador, parto(e.vaca, { servicioId: ajeno.id }))).rejects.toThrow(
      ServicioNoCorresponde,
    );
  });

  it('avisa si el parto viene muy seguido del anterior', async () => {
    await e.parto.ejecutar(operador, parto(e.vaca, { fecha: '2026-09-05' }));
    const otra = { sexo: 'macho' as const, arete: 'C-2', nombre: null, pesoAlNacerKg: null };
    const resultado = await e.parto.ejecutar(operador, parto(e.vaca, { fecha: '2026-09-20', crias: [otra] }));

    expect(resultado.avisos.map((a) => a.codigo)).toContain('parto_muy_seguido');
  });
});

describe('la reproducción de la hembra', () => {
  it('la ficha dice el estado y la fecha probable de parto', async () => {
    await e.diagnostico.ejecutar(operador, diagnostico(e.vaca));

    const ficha = await e.ficha.ejecutar(operador, e.vaca);

    expect(ficha).toMatchObject({ estado: 'prenada', fechaProbableDeParto: '2027-05-01' });
  });

  it('sin eventos está vacía', async () => {
    expect((await e.ficha.ejecutar(operador, e.vaca)).estado).toBe('vacia');
  });
});
