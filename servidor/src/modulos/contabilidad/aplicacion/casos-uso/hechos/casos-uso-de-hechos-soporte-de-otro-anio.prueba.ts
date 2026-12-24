/** CT-ORI-m, H1 y H4: el gasto se mueve según el año y la cuenta de la partida que lo cargó. */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarEscenarioDeInventarios,
  deInventarios,
  renglon,
} from '../../../pruebas/escenario-de-hechos-de-inventarios.soporte.js';
import { eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';
import { saldoDe, saldosDe } from '../../../pruebas/saldos-de-partidas.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDeInventarios>>;
const cuentas = {} as Record<'sin' | 'con' | 'otra', string>;

const resultados = async (codigo: string) =>
  (
    await e.crearDetalle({
      ...{ codigo, nombre: `Gasto ${codigo}`, tipo: 'resultados', rubro: 'otros_gastos' },
      ...{ claseDeFlujo: 'operacion', naturaleza: 'deudora' },
    })
  ).id;

const enlazar = (llave: 'sin_soporte' | 'con_soporte', cuentaId: string) =>
  e.enlaces.enlazar('faltantes_de_inventario', cuentaId, llave);

beforeEach(async () => {
  e = await armarEscenarioDeInventarios();
  cuentas.sin = await resultados('2.6');
  cuentas.con = await resultados('2.7');
  cuentas.otra = await resultados('2.8');
  enlazar('sin_soporte', cuentas.sin);
});

const faltante = (fecha: string, costoCentavos = 100_000) =>
  deInventarios('ajuste_aprobado', {
    documentoId: 'ajuste-1',
    fecha,
    numeroDeAjuste: 1,
    renglones: [renglon({ causa: 'faltante', conSoporte: false, destinoOriginal: null, costoCentavos })],
  });

const soporte = (nombre: 'completado' | 'retirado', fecha: string, fechaDelFaltante: string) =>
  eventoRegistrado(`inventarios.soporte_de_faltante_${nombre}`, {
    ...{ empresaId: 'e', ajusteId: 'a', documentoId: 'ajuste-1', movimientoId: 'm', tipoDeInventario: 'mercaderia' },
    ...{ fecha, fechaDelFaltante, costoCentavos: 100_000 },
  });

const anio = (ejercicio: number) => [saldoDe(e, cuentas.sin, ejercicio), saldoDe(e, cuentas.con, ejercicio)];

describe('H1: el soporte que llega para un gasto de otro año', () => {
  it('A: se reprocesa ya en el año siguiente: sin partida, con aviso y texto, fechado en un día abierto', async () => {
    await e.avisar(faltante('2026-11-10'));
    const tarde = soporte('completado', '2026-12-15', '2026-11-10');
    await e.avisar(tarde);
    expect(e.hechos.de(tarde.id)?.estado).toBe('con_error');
    e.periodos.poner(2026, 12, 'cerrado');
    enlazar('con_soporte', cuentas.con);

    await e.reprocesar();

    expect(saldosDe(e, 2027)).toEqual({});
    expect(anio(2026)).toEqual([100_000, 0]);
    expect(e.hechos.avisos.get(tarde.id)).toBe('soporte_de_ejercicio_anterior');
    expect(e.hechos.de(tarde.id)).toMatchObject({
      estado: 'sin_partida',
      fechaDelHecho: '2027-01-01',
      errorDetalle:
        'El soporte llegó el 15/12/2026, pero el gasto quedó en la contabilidad de 2026 y el cambio caería en 2027: ' +
        'no se movieron Q 1,000.00.',
    });
  });

  it('B: el faltante de diciembre asentado en enero sí se mueve en enero', async () => {
    enlazar('con_soporte', cuentas.con);
    e.periodos.poner(2026, 12, 'cerrado');
    await e.avisar(faltante('2026-12-20'));

    await e.avisar(soporte('completado', '2027-01-15', '2026-12-20'));

    expect(anio(2027)).toEqual([0, 100_000]);
  });

  it('C: con diciembre reabierto, la partida queda en enero, donde está el gasto', async () => {
    enlazar('con_soporte', cuentas.con);
    e.periodos.poner(2026, 12, 'cerrado');
    await e.avisar(faltante('2026-12-20'));
    e.periodos.poner(2026, 12, 'abierto');

    await e.avisar(soporte('completado', '2026-12-28', '2026-12-20'));

    expect(saldosDe(e, 2026)).toEqual({});
    expect(anio(2027)).toEqual([0, 100_000]);
  });

  it('el soporte retirado de un gasto de otro año no se mueve y lo dice', async () => {
    enlazar('con_soporte', cuentas.con);
    await e.avisar(faltante('2026-11-10'), soporte('completado', '2026-11-20', '2026-11-10'));
    const retiro = soporte('retirado', '2027-01-15', '2026-11-10');

    await e.avisar(retiro);

    expect(anio(2027)).toEqual([0, 0]);
    expect(e.hechos.de(retiro.id)?.errorDetalle).toContain('El soporte se retiró el 15/01/2027');
    expect(e.hechos.avisos.get(retiro.id)).toBe('soporte_retirado_de_ejercicio_anterior');
  });
});

describe('H1: cargos en dos años', () => {
  it('D: se mueve lo del año en que cae el cambio y queda el aviso por lo demás', async () => {
    enlazar('con_soporte', cuentas.con);
    await e.avisar(faltante('2026-11-10', 80_000), faltante('2027-01-10', 20_000));
    const tarde = soporte('completado', '2027-01-15', '2026-11-10');

    await e.avisar(tarde);

    expect(anio(2027)).toEqual([0, 20_000]);
    expect(e.hechos.de(tarde.id)).toMatchObject({
      estado: 'contabilizado',
      errorDetalle: 'Se movieron Q 200.00. Quedaron Q 800.00 en la contabilidad de 2026, que no se movieron.',
    });
    expect(e.hechos.avisos.get(tarde.id)).toBe('soporte_de_ejercicio_anterior');
  });
});

describe('H4: el soporte retirado vuelve desde la cuenta que lo recibió', () => {
  it('con el enlace cambiado entre cada paso, las cuentas de paso quedan en cero', async () => {
    enlazar('con_soporte', cuentas.con);
    await e.avisar(faltante('2026-03-10'), soporte('completado', '2026-03-12', '2026-03-10'));
    enlazar('con_soporte', cuentas.otra);

    await e.avisar(soporte('retirado', '2026-03-15', '2026-03-10'));

    expect([saldoDe(e, cuentas.sin), saldoDe(e, cuentas.con), saldoDe(e, cuentas.otra)]).toEqual([100_000, 0, 0]);
    await e.avisar(soporte('completado', '2026-03-18', '2026-03-10'));
    expect([saldoDe(e, cuentas.sin), saldoDe(e, cuentas.con), saldoDe(e, cuentas.otra)]).toEqual([0, 0, 100_000]);
  });
});

describe('H1: la fecha del cambio es la de la primera partida que tiene el cargo', () => {
  it('una partida anterior del documento, sin la marca, no adelanta el cambio', async () => {
    enlazar('con_soporte', cuentas.con);
    e.enlaces.enlazar('donaciones_y_muestras', cuentas.otra, 'donacion');
    await e.avisar(
      deInventarios('ajuste_aprobado', {
        ...{ documentoId: 'ajuste-1', fecha: '2026-01-10', numeroDeAjuste: 1 },
        renglones: [renglon({ causa: 'donacion', conSoporte: true, destinoOriginal: null })],
      }),
      faltante('2026-03-05'),
    );
    const tarde = soporte('completado', '2026-02-01', '2026-03-05');

    await e.avisar(tarde);

    const del = e.partidasAutomaticas().find((p) => p.instantanea().hechoEventoId === tarde.id)!;
    expect(del.fecha).toBe('2026-03-05');
  });
});
