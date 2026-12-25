/**
 * Lógica pura: qué familia de documento se propone y en qué orden se ofrecen, con lo que el servidor dice del régimen
 * de la empresa en la fecha de emisión. La regla no se copia aquí.
 */
import type { TipoDeDocumento } from '../../servicios/documentos.api';
import type { TiposDelRegimen } from '../../servicios/tipos-del-regimen';
import { CODIGOS_DTE_DE_LA_FAMILIA, opcionesDeTipo } from './tipos-de-documento';

const FAMILIAS = Object.keys(CODIGOS_DTE_DE_LA_FAMILIA) as TipoDeDocumento[];
const familiaDe = (codigo: string) => FAMILIAS.find((f) => CODIGOS_DTE_DE_LA_FAMILIA[f].includes(codigo));
const esFactura = (familia: TipoDeDocumento) =>
  familia.startsWith('factura') && familia !== 'factura_especial_recibida';

export const familiasQueCaben = (tipos: TiposDelRegimen | null): TipoDeDocumento[] => [
  ...new Set((tipos?.ofrecidos ?? []).map(familiaDe).filter((f) => f !== undefined)),
];

/** La familia del propuesto; si el régimen no alcanza para proponer, la única que cabe; si no, ninguna. */
export function familiaAProponer(tipos: TiposDelRegimen | null): TipoDeDocumento | null {
  if (tipos?.propuesto) return familiaDe(tipos.propuesto) ?? null;
  const caben = familiasQueCaben(tipos);
  return caben.length === 1 ? caben[0]! : null;
}

const NO_CORRESPONDEN = 'No corresponden a su régimen';

/** Primero las facturas del régimen y los demás documentos; las facturas que no caben, aparte y al final. */
export function opcionesSegunRegimen(tipos: TiposDelRegimen | null) {
  const caben = familiasQueCaben(tipos);
  const todas = opcionesDeTipo();
  if (caben.length === 0) return todas;
  const fuera = (valor: TipoDeDocumento) => esFactura(valor) && !caben.includes(valor);
  return [
    ...todas.filter(({ valor }) => caben.includes(valor)),
    ...todas.filter(({ valor }) => !caben.includes(valor) && !fuera(valor)),
    ...todas.filter(({ valor }) => fuera(valor)).map((opcion) => ({ ...opcion, grupo: NO_CORRESPONDEN })),
  ];
}

/** El aviso de una factura que no es del régimen: por su código o, sin él, por el primero de su familia. */
export function avisoDelDocumento(
  tipos: TiposDelRegimen | null,
  tipo: TipoDeDocumento,
  tipoDte: string,
): string | null {
  if (!tipos || !esFactura(tipo)) return null;
  const codigos = CODIGOS_DTE_DE_LA_FAMILIA[tipo];
  const codigo = codigos.includes(tipoDte) ? tipoDte : codigos[0]!;
  return tipos.avisos[codigo] ?? null;
}
