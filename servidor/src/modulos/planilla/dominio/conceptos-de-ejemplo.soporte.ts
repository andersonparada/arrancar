import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { DatosDeConcepto } from './datos-de-concepto.js';

export const EMPRESA = Identificador.desde<'Empresa'>('11111111-1111-4111-8111-111111111111');

/** Los datos de un bono propio de la empresa; cada prueba cambia lo que le interesa. */
export const datosDeEjemplo = (cambios: Partial<DatosDeConcepto> = {}): DatosDeConcepto => ({
  codigo: 'BONO_ASISTENCIA',
  nombre: 'Bono de asistencia',
  nombreEnRecibo: null,
  tipo: 'ingreso',
  naturaleza: 'bonificacion_voluntaria',
  formaDeCalculo: 'monto_fijo',
  referenciaDeProductividad: null,
  valor: '100',
  proporcional: true,
  baseDePorcentaje: null,
  conceptosBaseIds: [],
  unidad: null,
  formulaTexto: null,
  ordenEnRecibo: 500,
  imprimir: true,
  activo: true,
  ...cambios,
});
