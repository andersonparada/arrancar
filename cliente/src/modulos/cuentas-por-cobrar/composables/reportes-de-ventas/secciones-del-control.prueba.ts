import { describe, expect, it } from 'vitest';
import type { ControlDelGuardado } from '../../servicios/reportes-de-ventas.api';
import { seccionesDelControl } from './secciones-del-control';

const VACIO: ControlDelGuardado = {
  salidas: [],
  porComprobar: [],
  salidasPorDestino: [],
  conteos: [],
  ajustes: [],
  anotadoDespuesDeUnAjuste: [],
};

describe('secciones de las salidas y los conteos en «Cobrado sin caja ni banco»', () => {
  it('sin datos no agrega ninguna sección', () => {
    expect(seccionesDelControl(VACIO)).toEqual([]);
  });

  it('pone nombres en lugar de claves y marca lo hecho por una sola persona', () => {
    const secciones = seccionesDelControl({
      ...VACIO,
      salidasPorDestino: [{ destino: 'dueno', cantidad: 1, total: '700.00' }],
      ajustes: [
        {
          fecha: '2027-01-08',
          tipo: 'saldo_inicial',
          monto: '150.00',
          motivo: 'Primer conteo',
          registradoPor: 'Ana',
          hechoPorUnaSolaPersona: true,
          fechaDeAnulacion: '2027-01-09',
          anuladoPor: 'Beto',
          motivoDeAnulacion: 'Contado mal',
        },
      ],
    });
    expect(secciones.map(({ titulo }) => titulo)).toEqual(['Salidas por destino', 'Ajustes de conteos']);
    expect(secciones[0]?.tabla.secciones[0]?.filas[0]?.celdas.destino).toBe('Dueño');
    expect(secciones[0]?.notas).toContainEqual(expect.stringContaining('No resta las salidas de meses anteriores'));
    expect(secciones[1]?.tabla.secciones[0]?.filas[0]?.celdas).toMatchObject({
      ...{ tipo: 'Saldo inicial', sola: 'Sí', anuladoPor: 'Beto', motivoDeAnulacion: 'Contado mal' },
    });
  });
});
