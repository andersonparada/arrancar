import { z } from 'zod';
import {
  decimalObligatorio,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { CAUSAS_DE_DESCARTE_DE_COMPRA } from '../../core/contratos/libro-de-compras-inventario.contratos.js';
import { CAUSAS_DE_RESTO } from '../../core/contratos/inventarios-restos.contratos.js';
import { BASES_DE_REBAJA } from '../dominio/rebaja.js';

const loteNuevo = z.object({
  codigo: textoObligatorio(40),
  fechaDeVencimiento: fechaOpcional(),
  fechaDeFabricacion: fechaOpcional(),
});

const renglonDeRecepcion = z
  .object({
    lineaId: idObligatorio(),
    articuloId: idObligatorio(),
    loteId: idOpcional(),
    loteNuevo: loteNuevo.nullish().transform((lote) => lote ?? null),
    cantidad: decimalObligatorio(4),
    unidadId: idOpcional(),
    monto: decimalObligatorio(2),
  })
  .refine((renglon) => !(renglon.loteId && renglon.loteNuevo), 'Elija un lote o escriba uno nuevo, no los dos.');

/** Cantidades y dinero viajan como texto; las reglas de negocio las revisa el dominio. */
export const esquemaRecepcion = z.object({
  fecha: fechaObligatoria(),
  bodegaId: idObligatorio(),
  observaciones: textoOpcional(500),
  /** «Es otra entrega»: por qué se recibe aunque haya una entrada sin factura del mismo artículo. */
  motivoDeOtraEntrega: z.string().trim().max(150).optional(),
  renglones: z.array(renglonDeRecepcion).min(1, 'Agregue al menos un renglón.').max(200),
});

/** La factura de la que se piden las recepciones vigentes (para elegir qué devolver). */
export const esquemaFiltrosDeRecepciones = z.object({ documentoDeCompraId: idObligatorio() });

export const esquemaDevolucion = z.object({
  fecha: fechaObligatoria(),
  lineaId: idObligatorio(),
  observaciones: textoOpcional(500),
  montoDeLaNota: decimalObligatorio(2).nullish(),
  renglones: z
    .array(
      z.object({
        movimientoDeEntradaId: idObligatorio(),
        cantidad: decimalObligatorio(4),
        unidadId: idOpcional(),
      }),
    )
    .min(1, 'Agregue al menos un renglón.')
    .max(200),
});

const sobreDeLaNota = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('recepciones') }),
  z.object({
    tipo: z.literal('saldos_iniciales'),
    movimientoIds: z.array(idObligatorio()).min(1, 'Elija al menos un renglón.').max(200),
  }),
  z.object({ tipo: z.literal('costo_adicional'), lineaId: idObligatorio() }),
]);

export const esquemaRebaja = z.object({
  fecha: fechaObligatoria(),
  lineaId: idObligatorio(),
  monto: decimalObligatorio(2),
  // La nota de un flete se reparte sin elegir base.
  base: opcionObligatoria(BASES_DE_REBAJA).default('valor'),
  sobre: sobreDeLaNota.nullish(),
  observaciones: textoOpcional(500),
});

export const esquemaDescarte = z.object({
  motivo: textoObligatorio(300),
  causa: opcionOpcional(CAUSAS_DE_DESCARTE_DE_COMPRA),
});

export const esquemaResto = z.object({
  causa: opcionObligatoria(CAUSAS_DE_RESTO),
  monto: decimalObligatorio(2),
  motivo: textoObligatorio(300),
  lineaCompensadaId: idOpcional(),
});

export const esquemaParamsResto = z.object({ restoId: z.uuid() });

export const esquemaFiltrosDePorRecibir = z.object({
  desde: fechaOpcional().optional(),
  hasta: fechaOpcional().optional(),
  proveedorId: z.uuid().optional(),
  conceptoId: z.uuid().optional(),
  notasSinMarca: z.stringbool().optional(),
});

export const esquemaFiltrosDeDescartadas = z.object({
  desde: fechaOpcional().optional(),
  hasta: fechaOpcional().optional(),
  proveedorId: z.uuid().optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(200).default(50),
});

export const esquemaParamsLinea = z.object({ lineaId: z.uuid() });

export type FiltrosDeRecepcionesSolicitados = z.infer<typeof esquemaFiltrosDeRecepciones>;
export type RecepcionSolicitada = z.infer<typeof esquemaRecepcion>;
export type DevolucionSolicitada = z.infer<typeof esquemaDevolucion>;
export type RebajaSolicitada = z.infer<typeof esquemaRebaja>;
export type DescarteSolicitado = z.infer<typeof esquemaDescarte>;
export type FiltrosDePorRecibirSolicitados = z.infer<typeof esquemaFiltrosDePorRecibir>;
export type FiltrosDeDescartadasSolicitados = z.infer<typeof esquemaFiltrosDeDescartadas>;
export type RestoSolicitado = z.infer<typeof esquemaResto>;
export type ParamsResto = z.infer<typeof esquemaParamsResto>;
export type ParamsLinea = z.infer<typeof esquemaParamsLinea>;
