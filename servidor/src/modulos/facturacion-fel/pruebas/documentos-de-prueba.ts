import type { DocumentoNeutral, LineaDeDocumento } from '../../core/contratos/facturacion-fel.contratos.js';
import type { SituacionFiscal } from '../dominio/documento/resolver-frases.js';

export const DIRECCION_DE_PRUEBA = {
  direccion: 'Km 10 carretera a la finca',
  codigoPostal: '01001',
  municipio: 'Guatemala',
  departamento: 'Guatemala',
  pais: 'GT',
};

/** Una línea gravada con el total que da cantidad × precio. */
export function lineaDePrueba(cambios: Partial<LineaDeDocumento> = {}): LineaDeDocumento {
  return {
    clase: 'bien',
    descripcion: 'Saco de maíz',
    unidad: 'UND',
    cantidad: '10',
    precioUnitario: '112.00',
    descuentoCentavos: 0,
    totalCentavos: 112_000,
    claseFiscal: 'gravada',
    escenarioDeExencion: null,
    ...cambios,
  };
}

const sumar = (lineas: LineaDeDocumento[]) => lineas.reduce((total, linea) => total + linea.totalCentavos, 0);

/** El caso A: contado, 10 × Q112.00. */
export function documentoDePrueba(cambios: Partial<DocumentoNeutral> = {}): DocumentoNeutral {
  const lineas = cambios.lineas ?? [lineaDePrueba()];
  return {
    tipoDte: 'FACT',
    emitidoEn: '2027-01-04T10:15:00-06:00',
    fechaDeEntrega: null,
    emisor: {
      nit: '12345679',
      razonSocial: 'Agropecuaria de Prueba, S. A.',
      nombreComercial: 'La Prueba',
      codigoDeEstablecimiento: 1,
      direccion: DIRECCION_DE_PRUEBA,
      regimenIva: 'general',
    },
    receptor: { clase: 'nit', identificacion: '76543218', nombre: 'Cliente de Prueba', correo: null, direccion: null },
    totalCentavos: sumar(lineas),
    abonos: [],
    notaSobre: null,
    ...cambios,
    lineas,
  };
}

export const ORIGEN_DE_PRUEBA = {
  tipoDte: 'FACT',
  autorizacion: '9F8A6B5C-1D2E-4F3A-9B8C-7D6E5F4A3B2C',
  serie: '9F8A6B5C',
  numero: '488525626',
  fechaDeEmision: '2027-01-04',
  motivo: 'Devolución',
};

export const fiscalDePrueba = (cambios: Partial<SituacionFiscal> = {}): SituacionFiscal => ({
  regimenIva: 'general',
  regimenIsr: 'utilidades',
  esAgenteDeRetencionIva: false,
  resoluciones: [],
  ...cambios,
});
