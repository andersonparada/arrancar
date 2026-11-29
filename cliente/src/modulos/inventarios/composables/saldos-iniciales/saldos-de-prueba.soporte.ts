import type { PantallaDeSaldos, SaldoInicial } from '../../servicios/saldos-iniciales.api';

/** Un renglón de saldo inicial con valores razonables; cada prueba cambia lo que le importa. */
export const saldoDePrueba = (datos: Partial<SaldoInicial> = {}): SaldoInicial => ({
  id: 'm1',
  documentoId: 'd1',
  documentoNumero: 1,
  articuloId: 'a1',
  articuloCodigo: 'ART-1',
  articuloNombre: 'Maíz',
  tipoDeInventario: 'mercaderia',
  bodegaId: 'b1',
  bodegaCodigo: 'B1',
  bodegaNombre: 'Bodega central',
  loteId: null,
  loteCodigo: null,
  loteVencimiento: null,
  cantidad: '10.0000',
  unidadId: 'u1',
  unidadNombre: 'Libra',
  cantidadBase: '10.0000',
  unidadBaseNombre: 'Libra',
  costoTotal: '100.00',
  costoUnitario: '10.000000',
  fechaDeCapa: '2026-01-01',
  ...datos,
});

export const pantallaDePrueba = (datos: Partial<PantallaDeSaldos> = {}): PantallaDeSaldos => ({
  fechaDeInicio: '2026-01-02',
  fechaDelSaldo: '2026-01-01',
  cargaCerrada: false,
  metodo: { elegido: true, metodo: 'peps' },
  totales: { renglones: 0, articulos: 0, valor: '0.00' },
  saldos: [],
  ...datos,
});
