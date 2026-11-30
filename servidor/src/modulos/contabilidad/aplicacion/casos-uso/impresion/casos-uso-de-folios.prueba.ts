import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  armarEscenarioDeImpresion,
  cerrarMeses,
  operador,
  partidaDelDiario,
  solicitudDelDiario,
  type EscenarioDeImpresion,
} from '../../../pruebas/escenario-de-impresion.soporte.js';

let escenario: EscenarioDeImpresion;

const habilitacion = { resolucion: 'SAT-2026-001', folioDesde: 1, folioHasta: 200 };

beforeEach(async () => {
  escenario = await armarEscenarioDeImpresion();
  escenario.lector.partidas = [partidaDelDiario(1)];
});

describe('GuardarHabilitacion', () => {
  it('registra la resolución y el rango, y el siguiente folio es el primero habilitado', async () => {
    const folios = await escenario.habilitar.ejecutar(operador, 'diario', {
      habilitacion: { ...habilitacion, folioDesde: 51 },
    });

    expect(folios).toMatchObject({ ultimoFolio: 50, siguienteFolio: 51, foliosRestantes: 150, aviso: null });
    expect(escenario.auditoria.entradas).toHaveLength(0);
  });

  it('reemplazar una habilitación deja la anterior en la auditoría permanente', async () => {
    await escenario.habilitar.ejecutar(operador, 'diario', { habilitacion });

    await escenario.habilitar.ejecutar(operador, 'diario', {
      habilitacion: { resolucion: 'SAT-2027-002', folioDesde: 1, folioHasta: 400 },
    });

    expect(escenario.auditoria.entradas).toHaveLength(1);
    expect(escenario.auditoria.entradas[0]).toMatchObject({
      recurso: 'contabilidad.folios',
      accion: 'corregir',
      registroId: `${operador.empresaId}:diario`,
      anterior: { ultimoFolio: 0, habilitacion },
    });
  });

  it('avisa cuando quedan menos de 20 folios', async () => {
    const folios = await escenario.habilitar.ejecutar(operador, 'diario', {
      habilitacion: { ...habilitacion, folioHasta: 15 },
    });

    expect(folios.aviso).toContain('Quedan 15 folios');
  });

  it('el último folio debe caer dentro de la habilitación y no bajar de lo ya impreso', async () => {
    await expect(
      escenario.habilitar.ejecutar(operador, 'diario', { habilitacion, ultimoFolio: 500 }),
    ).rejects.toMatchObject({ codigo: 'habilitacion_invalida' });
    await expect(
      escenario.habilitar.ejecutar(operador, 'diario', {
        habilitacion: { ...habilitacion, folioDesde: 9, folioHasta: 3 },
      }),
    ).rejects.toMatchObject({ codigo: 'habilitacion_invalida' });

    await cerrarMeses(escenario, 1);
    await escenario.habilitar.ejecutar(operador, 'diario', { habilitacion });
    await escenario.imprimir.ejecutar(operador, solicitudDelDiario({ hastaMes: 1 }));

    await expect(
      escenario.habilitar.ejecutar(operador, 'diario', { habilitacion: null, ultimoFolio: 0 }),
    ).rejects.toMatchObject({
      codigo: 'folio_menor_que_lo_impreso',
    });
  });
});

describe('ListarImpresiones y ObtenerFolios', () => {
  it('trae los cuatro libros con sus folios aunque la empresa no haya tocado ninguno', async () => {
    const lista = await escenario.listarImpresiones.ejecutar(operador);

    expect(lista.folios.map((f) => [f.libro, f.nombreDelLibro, f.siguienteFolio])).toEqual([
      ['diario', 'Libro Diario', 1],
      ['mayor', 'Libro Mayor', 1],
      ['inventarios', 'Libro de Inventarios', 1],
      ['estados_financieros', 'Libro de Estados Financieros', 1],
    ]);
  });

  it('P-5: avisa del atraso del Diario cuando el primer mes sin imprimir terminó hace más de dos meses; solo avisa', async () => {
    const sinImprimir = await escenario.listarImpresiones.ejecutar(operador);
    expect(sinImprimir.avisos).toHaveLength(1);
    expect(sinImprimir.avisos[0]).toContain('desde 2026-01');

    await cerrarMeses(escenario, 5);
    await escenario.imprimir.ejecutar(operador, solicitudDelDiario({ hastaMes: 5 }));
    expect((await escenario.listarImpresiones.ejecutar(operador)).avisos[0]).toContain('desde 2026-06');

    await cerrarMeses(escenario, 6);
    await escenario.imprimir.ejecutar(operador, solicitudDelDiario({ desdeMes: 6, hastaMes: 6 }));
    expect((await escenario.listarImpresiones.ejecutar(operador)).avisos).toHaveLength(0);
  });

  it('abre el PDF de una impresión y no el anexo ni la constancia que no tiene', async () => {
    await cerrarMeses(escenario, 1);
    const { impresion } = await escenario.imprimir.ejecutar(operador, solicitudDelDiario({ hastaMes: 1 }));

    const pdf = await escenario.abrir.ejecutar(operador, { id: impresion.id, parte: 'pdf' });

    expect(pdf.nombre).toBe('diario-2026-folios-1-1-pdf.pdf');
    await expect(escenario.abrir.ejecutar(operador, { id: impresion.id, parte: 'anexo' })).rejects.toBeInstanceOf(
      RecursoNoEncontrado,
    );
    await expect(escenario.abrir.ejecutar(operador, { id: impresion.id, parte: 'constancia' })).rejects.toBeInstanceOf(
      RecursoNoEncontrado,
    );
  });
});
