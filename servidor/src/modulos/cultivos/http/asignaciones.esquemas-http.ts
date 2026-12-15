import { z } from 'zod';
import {
  decimalObligatorio,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

const booleanoDeTexto = z
  .enum(['true', 'false'])
  .optional()
  .transform((valor) => (valor === undefined ? undefined : valor === 'true'));

/** Forma de una asignación: de dónde viene (línea del libro o movimiento de Bancos) y a dónde va (ciclo o bolsa). */
export const esquemaAsignacion = z
  .object({
    origen: opcionObligatoria(['linea_de_compra', 'movimiento_bancario']),
    origenId: idObligatorio(),
    cicloId: idOpcional(),
    localidadId: idOpcional(),
    rubroId: idObligatorio(),
    monto: decimalObligatorio(2),
    observaciones: textoOpcional(300),
  })
  .refine((asignacion) => asignacion.cicloId !== null || asignacion.localidadId !== null, {
    message: 'Indique el ciclo o la localidad de la bolsa común.',
    path: ['cicloId'],
  });

/** Una renta en especie del mes: el monto no se escribe, sale de cantidad × valor de mercado. */
export const esquemaRentaEnEspecie = z
  .object({
    contratoId: idObligatorio(),
    cicloId: idOpcional(),
    localidadId: idOpcional(),
    rubroId: idObligatorio(),
    mes: fechaObligatoria(),
    cantidad: decimalObligatorio(4),
    articuloId: idObligatorio(),
    valorUnitario: decimalObligatorio(6),
    confirmarArticuloDistinto: z.boolean().default(false),
    observaciones: textoOpcional(300),
  })
  .refine((renta) => renta.cicloId !== null || renta.localidadId !== null, {
    message: 'Indique el ciclo o la localidad de la bolsa común.',
    path: ['cicloId'],
  });

export const esquemaAnulacionDeAsignacion = z.object({ motivo: textoObligatorio(300) });

export const esquemaFiltrosDeAsignaciones = z.object({
  cicloId: z.uuid().optional(),
  localidadId: z.uuid().optional(),
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
  incluirAnuladas: booleanoDeTexto,
  soloBolsa: booleanoDeTexto,
});

export const esquemaFiltrosPorAsignar = z.object({
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
  proveedorId: z.uuid().optional(),
  conceptoId: z.uuid().optional(),
});

export const esquemaParamsAsignacion = z.object({ asignacionId: z.uuid() });

export type AsignacionSolicitada = z.infer<typeof esquemaAsignacion>;
export type RentaEnEspecieSolicitada = z.infer<typeof esquemaRentaEnEspecie>;
export type AnulacionDeAsignacionSolicitada = z.infer<typeof esquemaAnulacionDeAsignacion>;
export type FiltrosDeAsignacionesSolicitados = z.infer<typeof esquemaFiltrosDeAsignaciones>;
export type FiltrosPorAsignarSolicitados = z.infer<typeof esquemaFiltrosPorAsignar>;
export type ParamsAsignacion = z.infer<typeof esquemaParamsAsignacion>;
