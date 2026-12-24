import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CargoParaCobrar, RetencionPorDescontar } from '../../servicios/tipos-de-cobros';
import type { RetencionNuevaEditada } from './edicion-de-cobro';

/** Lo que se lee de una retención nueva antes de guardar: se rechazará (`grave`) o conviene revisarla. */
export interface AvisoDeRetencion {
  grave: boolean;
  texto: string;
}

const YA_ANOTADA =
  'Ya está anotada y sin descontar: elíjala en la lista. Si está mal escrita, anúlela primero en Libro de ventas.';

const referenciaDe = ({ serie, numero }: CargoParaCobrar): string => (serie ? `${serie}-${numero}` : numero);
const igual = (una: string, otra: string): boolean => una.trim().toUpperCase() === otra.trim().toUpperCase();

function esLaMisma(cargo: CargoParaCobrar, { referenciaDeSaldoInicial, antecedente }: RetencionPorDescontar): boolean {
  if (!antecedente?.anulado || antecedente.tipoDelDocumento !== cargo.tipo) return false;
  return igual(referenciaDeSaldoInicial!, referenciaDe(cargo));
}

function seParece(cargo: CargoParaCobrar, monto: string, pendiente: RetencionPorDescontar): boolean {
  const { antecedente, referenciaDeSaldoInicial } = pendiente;
  if (igual(referenciaDeSaldoInicial!, referenciaDe(cargo))) return true;
  if (aCentavos(pendiente.monto) === aCentavos(monto.trim())) return true;
  return antecedente?.tipoDelDocumento === cargo.tipo && antecedente.fechaDelDocumento === cargo.fechaEmision;
}

/** La comparación que hace el servidor con las retenciones sin descontar, para decirlo antes de guardar. */
export function avisoDeRetencionParecida(
  nueva: RetencionNuevaEditada,
  { cargos, disponibles }: { cargos: CargoParaCobrar[]; disponibles: RetencionPorDescontar[] },
): AvisoDeRetencion | null {
  const cargo = cargos.find(({ id }) => id === nueva.cargoId);
  if (!cargo || cargo.documentoId !== null || !nueva.regla) return null;
  const pendientes = disponibles.filter(
    ({ regla, referenciaDeSaldoInicial }) => regla === nueva.regla && referenciaDeSaldoInicial !== null,
  );
  if (pendientes.some((pendiente) => esLaMisma(cargo, pendiente))) return { grave: true, texto: YA_ANOTADA };
  const parecida = pendientes.find((pendiente) => seParece(cargo, nueva.monto, pendiente));
  if (!parecida) return null;
  return {
    grave: false,
    texto: `Este cliente ya tiene una retención parecida sin descontar (${parecida.referenciaDeSaldoInicial}, ${formatearMonto(parecida.monto)}). Si es la misma, elíjala en la lista.`,
  };
}
