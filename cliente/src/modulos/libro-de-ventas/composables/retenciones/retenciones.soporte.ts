import type { ConstanciaConRetenciones, ConstanciaRecibida } from '../../servicios/constancias.api';
import type { RetencionRecibida } from '../../servicios/retenciones.api';

/** Una retención de prueba; lo que se pase pisa lo de omisión. */
export function retencionRecibida(cambios: Partial<RetencionRecibida> = {}): RetencionRecibida {
  return {
    id: 'r1',
    documentoId: 'd1',
    clienteId: 'c1',
    regla: 'iva_otro_agente',
    nombreDeLaRegla: 'IVA otro agente',
    impuesto: 'iva',
    origen: 'calculada',
    referenciaDeSaldoInicial: null,
    fechaDelDocumento: '2026-11-10',
    base: '1000.00',
    porcentaje: '15.00',
    montoPropuesto: '150.00',
    monto: '150.00',
    motivoDelAjuste: null,
    esIndebida: false,
    constanciaId: null,
    periodoDeAplicacion: '2026-11-01',
    descontadaEn: null,
    cobroId: null,
    estado: 'vigente',
    estadoVisible: 'esperada',
    ...cambios,
  };
}

export function constanciaRecibida(cambios: Partial<ConstanciaRecibida> = {}): ConstanciaRecibida {
  return {
    id: 'k1',
    clienteId: 'c1',
    impuesto: 'iva',
    numero: '555',
    fecha: '2026-11-20',
    total: '150.00',
    tieneArchivo: false,
    esElDocumento: false,
    estado: 'vigente',
    ...cambios,
  };
}

export function constanciaConRetenciones(cambios: Partial<ConstanciaConRetenciones> = {}): ConstanciaConRetenciones {
  return { ...constanciaRecibida(), retenciones: [retencionRecibida({ constanciaId: 'k1' })], ...cambios };
}
