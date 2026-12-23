import type { CargoParaCobrar, RetencionPorDescontar } from '../../servicios/tipos-de-cobros';

/** La retención sobre un saldo inicial: cuáles la admiten y cuál es el documento de una ya registrada. */
const TIPOS_QUE_LA_ADMITEN = ['factura', 'factura_cambiaria', 'nota_de_debito'];

/** Los documentos del libro y las facturas y notas de débito de la carga inicial; nunca «Otro cargo». */
export const admiteRetencion = ({ documentoId, origen, tipo }: CargoParaCobrar): boolean =>
  documentoId !== null || (origen === 'saldo_inicial' && TIPOS_QUE_LA_ADMITEN.includes(tipo));

export const admiteRetencionInicial = (cargo: CargoParaCobrar): boolean =>
  cargo.documentoId === null && admiteRetencion(cargo);

/** Las que se pueden descontar ahora: su documento sigue pendiente, o son de un saldo inicial y hay dónde ponerlas. */
export function retencionesCobrables(
  disponibles: RetencionPorDescontar[],
  cargos: CargoParaCobrar[],
): RetencionPorDescontar[] {
  const hayIniciales = cargos.some(admiteRetencionInicial);
  return disponibles.filter(({ documentoId, referenciaDeSaldoInicial }) =>
    documentoId
      ? cargos.some((cargo) => cargo.documentoId === documentoId)
      : referenciaDeSaldoInicial !== null && hayIniciales,
  );
}

const coincide = (referencia: string, { serie, numero }: CargoParaCobrar): boolean => {
  const buscada = referencia.trim().toUpperCase();
  return [serie ? `${serie}-${numero}` : numero, numero].some((texto) => texto.toUpperCase() === buscada);
};

/** El documento que se propone para cada retención sin documento: solo si uno solo coincide con su referencia. */
export function cargosPropuestos(
  disponibles: RetencionPorDescontar[],
  cargos: CargoParaCobrar[],
): Record<string, string> {
  const propuestos: Record<string, string> = {};
  for (const { id, referenciaDeSaldoInicial } of disponibles) {
    if (!referenciaDeSaldoInicial) continue;
    const iguales = cargos.filter(
      (cargo) => admiteRetencionInicial(cargo) && coincide(referenciaDeSaldoInicial, cargo),
    );
    if (iguales.length === 1) propuestos[id] = iguales[0]!.id;
  }
  return propuestos;
}
