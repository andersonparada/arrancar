import { describe, expect, it } from 'vitest';
import type { ArchivoDeBanca } from '../../servicios/pagos.tipos';
import { archivoDeBancaCsv, nombreDelArchivoDeBanca } from './archivo-de-banca';

const archivo: ArchivoDeBanca = {
  pagoId: 'p',
  numeroDelPago: '3-2026',
  registros: 2,
  total: '300.00',
  avisos: [],
  renglones: [
    { nombre: 'Ana, la de Pérez', banco: 'Banrural', tipoDeCuenta: 'ahorro', numeroDeCuenta: '123', monto: '100.00' },
    { nombre: 'Luis', banco: 'BI', tipoDeCuenta: null, numeroDeCuenta: '456', monto: '200.00' },
  ],
};

describe('archivoDeBancaCsv', () => {
  it('lleva los renglones, el número de registros y el total, y cita lo que lleva coma', () => {
    const filas = archivoDeBancaCsv(archivo).split('\r\n');
    expect(filas[1]).toBe('"Ana, la de Pérez",Banrural,ahorro,123,100.00');
    expect(filas[2]).toBe('Luis,BI,,456,200.00');
    expect(filas.slice(-2)).toEqual(['Registros,2', 'Total,300.00']);
  });

  it('neutraliza las celdas que Excel leería como fórmula', () => {
    const peligroso: ArchivoDeBanca = {
      ...archivo,
      renglones: [
        {
          nombre: '=HYPERLINK("http://x")',
          banco: '+cmd|calc',
          tipoDeCuenta: '@x',
          numeroDeCuenta: '-1',
          monto: '1.00',
        },
        { nombre: '\tTab', banco: '\rRet', tipoDeCuenta: null, numeroDeCuenta: '9', monto: '2.00' },
      ],
    };
    const filas = archivoDeBancaCsv(peligroso).split('\r\n');
    expect(filas[1]).toBe('"\'=HYPERLINK(""http://x"")",\'+cmd|calc,\'@x,\'-1,1.00');
    expect(filas[2]).toBe(`'\tTab,"'\rRet",,9,2.00`);
  });

  it('nombra el archivo con el número del pago', () => {
    expect(nombreDelArchivoDeBanca(archivo)).toBe('pago-de-planilla-3-2026.csv');
  });
});
