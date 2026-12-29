import { beforeEach, describe, expect, it } from 'vitest';
import {
  AperturaSinArmar,
  FoliosHabilitadosInsuficientes,
  MesesYaImpresos,
  PeriodoSinCerrarParaImprimir,
  PuenteDeAperturaSinCuadrar,
  SolicitudDeImpresionInvalida,
} from '../../../dominio/impresion/errores-de-impresion.js';
import { ReglasDeImpresionDefinitiva } from './reglas-de-impresion-definitiva.js';
import {
  armarEscenarioDeImpresion,
  cerrarMeses,
  operador,
  partidaDelDiario,
  solicitudDelDiario,
  type EscenarioDeImpresion,
} from '../../../pruebas/escenario-de-impresion.soporte.js';

let escenario: EscenarioDeImpresion;

/** 20 partidas de tres líneas más el encabezado y el total: 62 líneas, dos hojas. */
const conDosHojas = () => Array.from({ length: 20 }, (_, i) => partidaDelDiario(i + 1));

beforeEach(async () => {
  escenario = await armarEscenarioDeImpresion();
  escenario.lector.partidas = conDosHojas();
  await cerrarMeses(escenario, 3);
});

describe('ImprimirLibroEnDefinitivo', () => {
  it('gasta un folio por hoja, los pone en el PDF y deja definitivos los meses', async () => {
    const { impresion } = await escenario.imprimir.ejecutar(operador, solicitudDelDiario());

    expect(impresion).toMatchObject({ libro: 'diario', folioDesde: 1, folioHasta: 2, paginas: 2, tieneAnexo: false });
    expect(escenario.generador.pedidos[0]).toMatchObject({ sello: { tipo: 'folio', primerFolio: 1 } });
    expect((await escenario.obtenerFolios.ejecutar(operador, 'diario')).ultimoFolio).toBe(2);
    const estados = [...escenario.periodos.filas.values()].map((p) => [p.mes, p.estado, p.definitivoPor]);
    expect(estados).toEqual([
      [1, 'definitivo', 'impresion'],
      [2, 'definitivo', 'impresion'],
      [3, 'definitivo', 'impresion'],
    ]);
  });

  it('la segunda impresión sigue donde terminó la primera y la resolución rotula cada hoja', async () => {
    await escenario.habilitar.ejecutar(operador, 'diario', {
      habilitacion: { resolucion: 'SAT-123', folioDesde: 1, folioHasta: 100 },
    });
    await cerrarMeses(escenario, 4);
    await escenario.imprimir.ejecutar(operador, solicitudDelDiario());

    const segunda = await escenario.imprimir.ejecutar(operador, solicitudDelDiario({ desdeMes: 4, hastaMes: 4 }));

    expect(segunda.impresion).toMatchObject({ folioDesde: 3, resolucionDeHabilitacion: 'SAT-123' });
    expect(escenario.generador.pedidos[1]).toMatchObject({ resolucion: 'SAT-123' });
  });

  it('solo se imprime en definitivo lo cerrado', async () => {
    await expect(
      escenario.imprimir.ejecutar(operador, solicitudDelDiario({ desdeMes: 1, hastaMes: 4 })),
    ).rejects.toBeInstanceOf(PeriodoSinCerrarParaImprimir);
    expect(escenario.impresiones.filas).toHaveLength(0);
  });

  it('P-7: rechaza lo que pasa del rango habilitado y no gasta folios; sin habilitación no se revisa', async () => {
    await escenario.habilitar.ejecutar(operador, 'diario', {
      habilitacion: { resolucion: 'SAT-123', folioDesde: 1, folioHasta: 1 },
    });

    await expect(escenario.imprimir.ejecutar(operador, solicitudDelDiario())).rejects.toBeInstanceOf(
      FoliosHabilitadosInsuficientes,
    );
    expect((await escenario.obtenerFolios.ejecutar(operador, 'diario')).ultimoFolio).toBe(0);

    await escenario.habilitar.ejecutar(operador, 'diario', { habilitacion: null });
    await expect(escenario.imprimir.ejecutar(operador, solicitudDelDiario())).resolves.toBeDefined();
  });

  it('avisa cuando después de imprimir quedan menos de 20 folios habilitados', async () => {
    await escenario.habilitar.ejecutar(operador, 'diario', {
      habilitacion: { resolucion: 'SAT-123', folioDesde: 1, folioHasta: 10 },
    });

    const { aviso } = await escenario.imprimir.ejecutar(operador, solicitudDelDiario());

    expect(aviso).toContain('Quedan 8 folios');
  });

  it('P-4: con la puente de apertura con saldo no se imprime en definitivo, pero la copia sí, con leyenda', async () => {
    await cerrarMeses(escenario, 12, true);
    escenario.puente.saldo = 250_000;
    const estados = solicitudDelDiario({ libro: 'estados_financieros', desdeMes: 1, hastaMes: 11 });

    await expect(escenario.imprimir.ejecutar(operador, estados)).rejects.toBeInstanceOf(PuenteDeAperturaSinCuadrar);
    await escenario.copia.ejecutar(operador, solicitudDelDiario({ libro: 'inventarios', desdeMes: 1, hastaMes: 13 }));

    expect(escenario.generador.pedidos[0]).toMatchObject({
      sello: { tipo: 'copia' },
      leyenda: expect.stringContaining('2,500.00'),
    });
  });

  it.each([
    solicitudDelDiario({ desdeMes: 1, hastaMes: 13 }),
    solicitudDelDiario({ libro: 'mayor', desdeMes: 1, hastaMes: 13 }),
    solicitudDelDiario({ libro: 'inventarios', desdeMes: 1, hastaMes: 13 }),
  ])('con el año cerrado, $libro se imprime en definitivo con el 13', async (libro) => {
    await cerrarMeses(escenario, 12, true);

    await expect(escenario.imprimir.ejecutar(operador, libro)).resolves.toBeDefined();

    expect([...escenario.periodos.filas.values()].every((p) => p.estado === 'definitivo')).toBe(true);
  });

  it('con el año sin cerrar, nada se imprime con el 13', async () => {
    await cerrarMeses(escenario, 12);

    const libro = solicitudDelDiario({ libro: 'inventarios', desdeMes: 1, hastaMes: 13 });

    await expect(escenario.imprimir.ejecutar(operador, libro)).rejects.toMatchObject({
      codigo: 'periodo_sin_cerrar_para_imprimir',
    });
    expect(escenario.impresiones.filas).toHaveLength(0);
  });

  it('el Libro Diario no se ve afectado por la puente', async () => {
    escenario.puente.saldo = 250_000;

    await expect(escenario.imprimir.ejecutar(operador, solicitudDelDiario())).resolves.toBeDefined();
  });

  it('el Diario resumido genera también el anexo con el detalle', async () => {
    const { impresion } = await escenario.imprimir.ejecutar(operador, solicitudDelDiario({ modo: 'resumido' }));

    expect(impresion).toMatchObject({ modo: 'resumido', tieneAnexo: true });
    const [principal, anexo] = escenario.generador.pedidos;
    expect(principal!.sello).toMatchObject({ tipo: 'folio' });
    expect(anexo!.sello).toMatchObject({ tipo: 'anexo' });
    expect(anexo!.hojas.length).toBeGreaterThan(principal!.hojas.length);
    expect((await escenario.obtenerFolios.ejecutar(operador, 'diario')).ultimoFolio).toBe(principal!.hojas.length);
  });

  it('solo el Diario admite el modo resumido y el Libro de Inventarios pide el ejercicio completo', async () => {
    await expect(
      escenario.imprimir.ejecutar(operador, solicitudDelDiario({ libro: 'mayor', modo: 'resumido' })),
    ).rejects.toBeInstanceOf(SolicitudDeImpresionInvalida);
    await expect(
      escenario.imprimir.ejecutar(operador, solicitudDelDiario({ libro: 'inventarios', hastaMes: 3 })),
    ).rejects.toBeInstanceOf(SolicitudDeImpresionInvalida);
  });

  it('los mismos meses no se imprimen dos veces mientras la impresión siga vigente', async () => {
    await escenario.imprimir.ejecutar(operador, solicitudDelDiario());

    await expect(
      escenario.imprimir.ejecutar(operador, solicitudDelDiario({ desdeMes: 2, hastaMes: 2 })),
    ).rejects.toBeInstanceOf(MesesYaImpresos);
  });
});

describe('continuidad entre impresiones', () => {
  it('no se imprime marzo con enero y febrero sin imprimir, y el aviso nombra el primer mes atrasado', async () => {
    const marzo = solicitudDelDiario({ desdeMes: 3, hastaMes: 3 });

    await expect(escenario.imprimir.ejecutar(operador, marzo)).rejects.toMatchObject({
      codigo: 'impresion_con_hueco',
      detalles: { pendiente: '2026-01' },
    });
    expect(escenario.impresiones.filas).toHaveLength(0);
  });

  it('en orden sí, y cada libro lleva su propio orden', async () => {
    await escenario.imprimir.ejecutar(operador, solicitudDelDiario({ desdeMes: 1, hastaMes: 1 }));
    await escenario.imprimir.ejecutar(operador, solicitudDelDiario({ desdeMes: 2, hastaMes: 3 }));

    await expect(
      escenario.imprimir.ejecutar(operador, solicitudDelDiario({ libro: 'mayor', desdeMes: 2, hastaMes: 2 })),
    ).rejects.toMatchObject({ codigo: 'impresion_con_hueco' });
  });

  it('un mes de una impresión anulada se repone aunque haya impresiones posteriores', async () => {
    const primera = await escenario.imprimir.ejecutar(operador, solicitudDelDiario({ desdeMes: 1, hastaMes: 2 }));
    await escenario.imprimir.ejecutar(operador, solicitudDelDiario({ desdeMes: 3, hastaMes: 3 }));
    await escenario.anular.ejecutar(operador, primera.impresion.id, { motivo: 'Hoja manchada' });

    await expect(
      escenario.imprimir.ejecutar(operador, solicitudDelDiario({ desdeMes: 1, hastaMes: 2 })),
    ).resolves.toBeDefined();
  });
});

describe('Estados Financieros acumulados', () => {
  it('se imprimen semestrales y luego anuales, sin cruce ni orden entre sí; el Diario sí lo exige', async () => {
    await cerrarMeses(escenario, 12, true);
    const reglas = new ReglasDeImpresionDefinitiva(escenario);
    const exigir = (libro: 'diario' | 'estados_financieros', desdeMes: number, hastaMes: number) =>
      reglas.exigir({ solicitud: solicitudDelDiario({ libro, desdeMes, hastaMes }), fechaDeInicio: '2026-01-01' });
    for (const libro of ['diario', 'estados_financieros'] as const) {
      await escenario.impresiones.agregar('e', {
        libro,
        ejercicio: 2026,
        desdeMes: 1,
        hastaMes: 6,
      } as Parameters<typeof escenario.impresiones.agregar>[1]);
    }

    await expect(exigir('estados_financieros', 1, 11)).resolves.toBeUndefined();
    await expect(exigir('estados_financieros', 3, 3)).resolves.toBeUndefined();
    await expect(exigir('diario', 1, 12)).rejects.toBeInstanceOf(MesesYaImpresos);
  });
});

describe('GenerarCopiaDeLibro', () => {
  it('saca el PDF con «COPIA», sin guardar nada ni gastar folios, y de meses abiertos', async () => {
    const copia = await escenario.copia.ejecutar(operador, solicitudDelDiario({ desdeMes: 4, hastaMes: 5 }));

    expect(copia.nombre).toBe('diario-2026-meses-4-5-copia.pdf');
    expect(escenario.generador.pedidos[0]).toMatchObject({ sello: { tipo: 'copia' }, resolucion: null });
    expect(escenario.impresiones.filas).toHaveLength(0);
    expect(escenario.documentos.guardados.size).toBe(0);
    expect(escenario.folios.filas.size).toBe(0);
  });
});

describe('AnularImpresion', () => {
  it('marca la impresión, guarda la constancia y deja la auditoría; los folios no se reusan', async () => {
    const { impresion } = await escenario.imprimir.ejecutar(operador, solicitudDelDiario());

    const anulada = await escenario.anular.ejecutar(operador, impresion.id, { motivo: 'Hoja manchada' });

    expect(anulada).toMatchObject({ anulada: true, motivo: 'Hoja manchada', tieneConstancia: true });
    expect(escenario.auditoria.acciones()).toEqual(['contabilidad.impresiones:anular']);
    expect(escenario.auditoria.entradas[0]).toMatchObject({ registroId: impresion.id, motivo: 'Hoja manchada' });
    expect(escenario.generador.pedidos.at(-1)).toMatchObject({ sello: { tipo: 'constancia' } });
    const constancia = await escenario.abrir.ejecutar(operador, { id: impresion.id, parte: 'constancia' });
    expect(constancia.nombre).toContain('constancia');
    const otra = await escenario.imprimir.ejecutar(operador, solicitudDelDiario());
    expect(otra.impresion.folioDesde).toBe(3);
  });

  it('pide el motivo y no anula dos veces', async () => {
    const { impresion } = await escenario.imprimir.ejecutar(operador, solicitudDelDiario());

    await expect(escenario.anular.ejecutar(operador, impresion.id, { motivo: '  ' })).rejects.toMatchObject({
      codigo: 'motivo_de_anulacion_requerido',
    });
    await escenario.anular.ejecutar(operador, impresion.id, { motivo: 'Dañada' });
    await expect(escenario.anular.ejecutar(operador, impresion.id, { motivo: 'Otra vez' })).rejects.toMatchObject({
      codigo: 'impresion_ya_anulada',
    });
  });
});

describe('con la apertura sin armar (CT-ORI-i)', () => {
  const libros = [
    solicitudDelDiario(),
    solicitudDelDiario({ libro: 'mayor' }),
    solicitudDelDiario({ libro: 'estados_financieros' }),
    solicitudDelDiario({ libro: 'inventarios', desdeMes: 1, hastaMes: 13 }),
  ];
  const desarmar = async () => {
    const inicio = (await escenario.inicios.obtener())!;
    inicio.desmarcarIniciada();
    await escenario.inicios.guardar(inicio);
  };

  beforeEach(async () => {
    await cerrarMeses(escenario, 12, true);
    await desarmar();
  });

  it.each(libros)('$libro no se imprime en definitivo, sin gastar folios ni dejar meses definitivos', async (libro) => {
    await expect(escenario.imprimir.ejecutar(operador, libro)).rejects.toThrow(AperturaSinArmar);

    expect(escenario.impresiones.filas).toHaveLength(0);
    expect((await escenario.obtenerFolios.ejecutar(operador, libro.libro)).ultimoFolio).toBe(0);
    expect([...escenario.periodos.filas.values()].some((p) => p.estado === 'definitivo')).toBe(false);
  });

  // La copia de los Estados Financieros necesita los estados armados: el doble no los trae.
  it.each(libros.filter(({ libro }) => libro !== 'estados_financieros'))(
    'la copia de $libro sí sale, con su leyenda aunque la puente tenga saldo',
    async (libro) => {
      escenario.puente.saldo = 250_000;

      await escenario.copia.ejecutar(operador, libro);

      expect(escenario.generador.pedidos[0]!.leyenda).toBe(
        'La apertura de la contabilidad no está armada: a este libro le pueden faltar los saldos iniciales de los módulos.',
      );
    },
  );
});
