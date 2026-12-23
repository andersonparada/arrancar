import type { DocumentoAlCorte, ReciboAlCorte } from './cartera-al-corte.js';
import type { HechoDelCliente } from './estado-de-cuenta.js';

const cliente = { clienteId: 'c1', clienteNombre: 'Ana', nit: null };

export const cargo = (cambios: Partial<DocumentoAlCorte> = {}): DocumentoAlCorte => ({
  ...cliente,
  id: crypto.randomUUID(),
  lado: 'cargo',
  clase: 'formal',
  esSaldoInicial: false,
  tipo: 'factura',
  numero: 'A-1',
  fechaEmision: '2026-01-01',
  vencimiento: '2026-01-31',
  totalCentavos: 10000,
  saldoCentavos: 10000,
  ultimoAbono: null,
  contrasenaDelCliente: null,
  fechaDeContrasena: null,
  fechaProbableDePago: null,
  cobrosDadosDeBajaDespues: [],
  ...cambios,
});

export const recibo = (cambios: Partial<ReciboAlCorte> = {}): ReciboAlCorte => ({
  ...cliente,
  id: crypto.randomUUID(),
  clase: 'formal',
  numero: 'R-1',
  fecha: '2026-03-01',
  saldoCentavos: 2500,
  esAnticipo: false,
  ...cambios,
});

export const hecho = (cambios: Partial<HechoDelCliente> = {}): HechoDelCliente => ({
  llave: crypto.randomUUID(),
  fecha: '2026-03-10',
  concepto: 'documento',
  documento: 'A-1',
  clase: 'formal',
  montoCentavos: 10000,
  esAnulacion: false,
  ...cambios,
});
