import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

const NIVELES = ['empresa', 'instalacion'] as const;

/**
 * Los ajustes de los recibos en PDF (`docs/modulos/diseno-planilla.md` §11 y §25, PL-7). Cada empresa decide qué imprime;
 * ninguno cambia un cálculo ni apaga un control, así que no son auditados.
 */
export const configuracionDeImpresion: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.recibos_pdf.maximo_por_solicitud',
    descripcion:
      'Cuántos recibos como máximo caben en un PDF de toda la planilla (dibujarlos ocupa el servidor). Para más, se piden por trabajador.',
    esquema: z.number().int().min(1).max(500),
    predeterminado: 200,
    niveles: NIVELES,
    publica: false,
  }),
  definirConfiguracion({
    clave: 'planilla.recibos_pdf.permitir_sin_aprobar',
    descripcion:
      'Si se pueden imprimir los recibos de una planilla en borrador o calculada (para revisarlos). Apagarlo exige aprobarla primero.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: NIVELES,
    publica: false,
  }),
  definirConfiguracion({
    clave: 'planilla.recibos_pdf.copias',
    descripcion:
      'Cuántas hojas lleva cada recibo: 1 (original) o 2 (original para el trabajador y copia para la empresa).',
    esquema: z.union([z.literal(1), z.literal(2)]),
    predeterminado: 1,
    niveles: NIVELES,
    publica: false,
  }),
  definirConfiguracion({
    clave: 'planilla.recibos_pdf.mostrar_aportes_patronales',
    descripcion:
      'Si el recibo muestra también lo que la empresa paga además del sueldo (cuota patronal, IRTRA, INTECAP).',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: NIVELES,
    publica: false,
  }),
  definirConfiguracion({
    clave: 'planilla.recibos_pdf.leyenda_de_conformidad',
    descripcion: 'El texto sobre la firma del trabajador al pie del recibo.',
    esquema: z.string().trim().min(1).max(300),
    predeterminado: 'Recibí conforme el pago de mi salario y prestaciones del período indicado.',
    niveles: NIVELES,
    publica: false,
  }),
];
