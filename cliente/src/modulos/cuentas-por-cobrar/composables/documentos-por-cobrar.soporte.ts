import type { DocumentoPorCobrar } from '../servicios/tipos';

/** Un documento de prueba; cada prueba cambia lo que le importa. */
export function documentoDePrueba(cambios: Partial<DocumentoPorCobrar> = {}): DocumentoPorCobrar {
  return {
    id: 'doc-1',
    origen: 'libro_de_ventas',
    documentoId: null,
    clase: 'cargo',
    tipo: 'factura',
    clienteId: 'cli-1',
    clienteNombre: 'Finca La Esperanza',
    serie: 'A',
    numero: '123',
    documentoAfectadoId: null,
    fechaEmision: '2026-11-01',
    vencimiento: '2026-12-01',
    total: '1000.00',
    aplicado: '400.00',
    saldo: '600.00',
    contrasenaDelCliente: null,
    ingresadoEl: null,
    fechaDeContrasena: null,
    fechaProbableDePago: null,
    estado: 'vigente',
    vencido: false,
    ...cambios,
  };
}
