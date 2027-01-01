import { z } from 'zod';
import {
  decimalObligatorio,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { camposDeLasVentasCubiertas, exigirVentasDeLaLiga } from '../../core/compartido/http/ventas-de-la-liga.js';
import { TIPOS_DTE_DE_UNA_VENTA } from '../dominio/tipos-dte-de-una-venta.js';
import { esquemaDeLinea } from './lineas.esquemas-http.js';
import { camposDeLoteVencido } from './lotes-vencidos.esquemas-http.js';
import { esquemaDePago, MAXIMO_DE_PAGOS_POR_VENTA } from './ventas.esquemas-http.js';

/** Las que admite una factura del Libro de ventas. */
const MAXIMO_DE_LINEAS_CON_FACTURA = 200;

const lineaConPrecio = esquemaDeLinea
  .omit({ menuId: true, precioAlVender: true })
  .extend({ precioUnitario: decimalObligatorio(2) });

/** La factura escrita y lo que se vende: aquí sí viaja el precio, porque copia un documento ya emitido (VCJ-9). */
const camposDeLaVentaConFactura = z.object({
  cajaId: idObligatorio(),
  claveDeIdempotencia: z.uuid(),
  clienteId: idObligatorio(),
  localidadId: idObligatorio(),
  tipoDte: z.enum(TIPOS_DTE_DE_UNA_VENTA),
  serie: textoObligatorio(20),
  numero: textoObligatorio(20),
  autorizacion: z.guid('La autorización es el código de 36 caracteres de la factura.'),
  fechaDeEmision: fechaObligatoria(),
  total: decimalObligatorio(2),
  /** Vacías solo si la factura es de ventas ya anotadas: lo vendido sale de ellas. */
  lineas: z.array(lineaConPrecio).max(MAXIMO_DE_LINEAS_CON_FACTURA).default([]),
  pagos: z.array(esquemaDePago).max(MAXIMO_DE_PAGOS_POR_VENTA).default([]),
  condicion: z.enum(['contado', 'credito', 'mixto']).default('contado'),
  autorizacionDeLimiteId: idOpcional(),
  autorizacionDeCobroDirectoId: idOpcional(),
  /** Confirma un tipo de factura que no es el del régimen del mes. */
  tipoConfirmado: z.boolean().optional(),
  ...camposDeLasVentasCubiertas,
  esOtraVenta: z.boolean().optional(),
  fechaDelImpuesto: z.iso.date().nullish(),
  motivoDelImpuesto: textoOpcional(200),
  ...camposDeLoteVencido,
});

type VentaConFactura = z.infer<typeof camposDeLaVentaConFactura>;

/** El mes del impuesto solo se elige al ligar; en una venta nueva se ignoraría sin decirlo. */
function exigirLigaParaElMes(factura: VentaConFactura, contexto: z.RefinementCtx): void {
  if (factura.ventasAnotadas?.length) return;
  for (const campo of ['fechaDelImpuesto', 'motivoDelImpuesto'] as const) {
    if (!factura[campo]) continue;
    const message = 'El mes del impuesto solo se elige al ligar la factura con ventas ya anotadas.';
    contexto.addIssue({ code: 'custom', path: [campo], message });
  }
}

export const esquemaRegistrarVentaConFactura = camposDeLaVentaConFactura.superRefine((factura, contexto) => {
  exigirVentasDeLaLiga(factura, contexto);
  exigirLigaParaElMes(factura, contexto);
  if (factura.lineas.length > 0 || factura.ventasAnotadas?.length) return;
  contexto.addIssue({ code: 'custom', path: ['lineas'], message: 'Agregue al menos un producto.' });
});

export const esquemaFechaDeTipos = z.object({ fecha: z.iso.date() });

export type RegistrarVentaConFacturaSolicitada = z.infer<typeof esquemaRegistrarVentaConFactura>;
