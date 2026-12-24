import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { tablaDeSaldosPorCliente } from './tablas-al-corte';

const saldos = (devueltoDeCheques: string) =>
  tablaDeSaldosPorCliente({
    filtros: 'Cliente: todos',
    notas: [],
    corte: '2026-12-22',
    excluido: null,
    cobradoDeMas: { documentos: 0, monto: '0.00' },
    filas: [
      {
        ...{ clienteId: 'c1', clienteNombre: 'Ana', nit: null, clase: 'formal', posicion: 'deudor' },
        ...{ porCobrar: '12.00', vencido: '0.00', aFavor: '0.00', neto: '12.00', devueltoDeCheques },
      },
    ],
    totales: {
      ...{ porCobrar: '12.00', vencido: '0.00', aFavor: '0.00', neto: '12.00' },
      ...{ deudores: '12.00', acreedores: '0.00', deSaldosIniciales: '0.00', devueltoDeCheques },
    },
  });

describe('lo devuelto de cheques rechazados en los saldos', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('sale en su columna solo cuando hay algo', () => {
    const conDevuelto = saldos('2.00');

    expect(conDevuelto.columnas.at(-1)!.titulo).toBe('Devuelto de cheques rechazados');
    expect(conDevuelto.secciones[0]!.filas[0]!.celdas).toMatchObject({ devueltoDeCheques: '2.00' });
    expect(saldos('0.00').columnas.at(-1)!.titulo).toBe('Neto');
  });
});
