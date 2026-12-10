import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Costo, type CostoId, type PropiedadesDeCosto } from './costo.js';
import { CostoInvalido } from './errores-de-costo.js';

/** Lo que Inventarios manda al darle a una obra lo que salió de sus bodegas (`recibir_costo_de_inventario`). */
export interface DatosDeCostoDeInventario {
  empresaId: Identificador<'Empresa'>;
  activoId: string;
  documentoDeInventarioId: string;
  fecha: string;
  montoCentavos: number;
  /** U-6: por omisión `construccion` (material de la obra). */
  claseDeCosto?: 'construccion' | 'adquisicion';
}

/** Lo que este costo no tiene: línea del libro, mejora, división, soporte escrito, archivo ni anulación. */
const SIN_LO_DE_OTROS_ORIGENES = {
  documentoDeCompraId: null,
  lineaDeDocumentoId: null,
  mejoraId: null,
  divisionId: null,
  motivoFueraDelLibroFiscal: null,
  noEsEdificacion: false,
  documentoDeSoporte: null,
  archivoId: null,
  estado: 'vigente',
  anuladoEn: null,
  anuladoPor: null,
  motivoDeAnulacion: null,
} as const satisfies Partial<PropiedadesDeCosto>;

/**
 * El costo de los materiales o la mercadería que salieron de Inventarios hacia un activo en construcción (INV-AF): clase
 * «construcción», siempre al libro fiscal (su costo fiscal es el que ya tenía en el inventario) y con el documento de
 * Inventarios como referencia, sin llave.
 * @throws CostoInvalido si el monto no es un entero mayor que cero.
 */
export function costoDeInventario(datos: DatosDeCostoDeInventario): Costo {
  if (!Number.isInteger(datos.montoCentavos) || datos.montoCentavos <= 0)
    throw new CostoInvalido('El costo que llega de Inventarios es mayor que cero.');
  return Costo.reconstruir({
    ...SIN_LO_DE_OTROS_ORIGENES,
    id: Identificador.nuevo() as CostoId,
    empresaId: datos.empresaId,
    activoId: datos.activoId,
    origen: 'inventario',
    claseDeCosto: datos.claseDeCosto ?? 'construccion',
    referenciaDeOrigen: datos.documentoDeInventarioId,
    fecha: datos.fecha,
    montoCentavos: datos.montoCentavos,
    aplicaAlLibroFiscal: true,
    descripcion: 'Salida de Inventarios a obra o uso propio',
  });
}
