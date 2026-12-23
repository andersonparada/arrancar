/**
 * CXC-7: lo que la respuesta y la hoja «Notas» del Excel de cada reporte de cartera dicen de sus filtros y de lo que
 * dejan fuera, con y sin filtro, y la antigüedad por emisión.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { filasDeExcel } from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const REPORTES = `${RUTA}/reportes`;
const HOJA_DE_NOTAS = 1;
let e: EscenarioDeCobrosApi;
let lector: EscenarioDeCobrosApi['propietario'];

const nombres = ['Ana', 'Beto', 'Carla', 'Delia', 'Elsa', 'Fabio'];

/** Cada prueba con su usuario: el límite de reportes y de exportaciones es por usuario. */
beforeEach(async () => {
  lector = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
    ...{ nombres: nombres.shift()!, apellidos: 'Reportes' },
    permisos: ['ver', 'exportar'].map((accion) => `cuentas-por-cobrar.reportes-de-cartera.${accion}`),
  });
});

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobroscxcexcel');
  const factura = await e.facturar('1000.00');
  const deposito = { forma: 'deposito', medio: 'transferencia', cuentaBancariaId: e.cuentaBancariaId };
  const recibos = [
    { monto: '600.00', aplicaciones: [{ cargoId: factura.id, monto: '600.00' }] },
    { monto: '50.00', anticipo: { naturaleza: 'bien' }, claseDelSaldoAFavor: 'pago_de_control' },
  ];
  for (const recibo of recibos) {
    const respuesta = await e.cobrar({ ...deposito, ...recibo });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  }
});

const pedir = async (ruta: string) => {
  const respuesta = await lector.get(`${REPORTES}/${ruta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

/** Los renglones de la hoja «Notas», cada uno como un texto. */
async function notasDelExcel(reporte: string, consulta = ''): Promise<string[]> {
  const contenido = (await pedir(`${reporte}/exportar${consulta}`)) as Buffer;
  const filas = await filasDeExcel(contenido, HOJA_DE_NOTAS);
  return filas.map((fila) => fila.join(' ').trim());
}

const fueraDeLosFiltros = (notas: string[]) => notas.filter((nota) => nota.startsWith('Fuera de los filtros'));

describe('sin filtros no hay nada fuera', () => {
  it('cobros realizados y estado de cuenta: excluido nulo en la respuesta y ninguna nota en el Excel', async () => {
    const consultas = [
      ['cobros-realizados', ''],
      ['estado-de-cuenta', `?clienteId=${e.clienteId}`],
    ] as const;
    for (const [reporte, consulta] of consultas) {
      expect((await pedir(`${reporte}${consulta}`)).excluido).toBeNull();
      expect(fueraDeLosFiltros(await notasDelExcel(reporte, consulta))).toEqual([]);
    }
  });
});

describe('con filtro', () => {
  it('cobros realizados: lo cobrado más lo excluido es el total, y el Excel lo dice', async () => {
    const consulta = '?clase=formal&medio=transferencia';
    const filtrado = await pedir(`cobros-realizados${consulta}`);
    expect(filtrado).toMatchObject({ totales: { cobrado: '600.00' }, excluido: '50.00' });
    expect((await pedir('cobros-realizados')).totales.cobrado).toBe('650.00');
    const notas = await notasDelExcel('cobros-realizados', consulta);
    expect(notas).toContain(`${filtrado.filtros}.`);
    expect(fueraDeLosFiltros(notas)).toEqual(['Fuera de los filtros: Q 50.00 cobrados.']);
  });

  it('cobros realizados: si el filtro no deja nada fuera se dice con cero', async () => {
    const consulta = '?medio=transferencia';
    expect((await pedir(`cobros-realizados${consulta}`)).excluido).toBe('0.00');
    expect(fueraDeLosFiltros(await notasDelExcel('cobros-realizados', consulta))).toEqual([
      'Fuera de los filtros: Q 0.00 cobrados.',
    ]);
  });

  it('estado de cuenta: el saldo de la otra clase queda fuera', async () => {
    const consulta = `?clienteId=${e.clienteId}&clase=formal`;
    const estado = await pedir(`estado-de-cuenta${consulta}`);
    expect(estado).toMatchObject({ saldoFinal: '400.00', excluido: '-50.00' });
    const notas = await notasDelExcel('estado-de-cuenta', consulta);
    expect(notas).toContain(`${estado.filtros}.`);
    expect(fueraDeLosFiltros(notas)).toEqual(['Fuera de los filtros: Q -50.00 de saldo final.']);
  });

  it('los demás reportes nombran sus filtros en el Excel', async () => {
    const reportes = ['saldos-por-cliente', 'documentos-por-vencer', 'saldos-a-favor', 'castigos'];
    for (const reporte of [...reportes, 'anticipos-de-servicio-vencidos']) {
      const consulta = reporte.startsWith('anticipos') ? '?incluirSinVencer=true' : '?clase=control';
      const { filtros } = await pedir(`${reporte}${consulta}`);
      expect(await notasDelExcel(reporte, consulta), reporte).toContain(`${filtros}.`);
    }
    expect(fueraDeLosFiltros(await notasDelExcel('saldos-por-cliente', '?clase=control'))).toEqual([
      'Fuera de los filtros: Q 400.00 por cobrar y Q 0.00 a favor.',
    ]);
  });
});

describe('antigüedad por emisión', () => {
  it('la respuesta y el Excel dicen que no indica vencimiento', async () => {
    const nota = 'Días contados desde la emisión; no indica que esté vencido.';
    const antiguedad = await pedir('antiguedad?por=emision');
    expect(antiguedad.notas).toContain(nota);
    expect(antiguedad.filtros).toContain('Antigüedad: desde la emisión');
    expect(antiguedad.tramos[0]).toBe('0 a 30 días de emitido');
    expect(await notasDelExcel('antiguedad', '?por=emision')).toContain(nota);
    expect(await notasDelExcel('antiguedad')).not.toContain(nota);
  });
});
