/**
 * Qué se le dice a quien compensa según la bancarización (Decreto 20-2006, art. 20): compensar no es pagar por banco.
 * No se afirma que bajo el umbral no haya riesgo: el último párrafo del artículo pide escritura sin mencionar monto.
 */
import type { AvisoDelUmbral, TipoDeRespaldo } from './compensacion.js';
import { CompensacionBloqueadaPorElUmbral, UmbralPorConfirmar } from './errores.js';

export interface BancarizacionPorRevisar {
  /** Por qué llega al umbral; `null` si no llega. */
  motivo: string | null;
  /** Qué perdería la empresa; `null` si faltan datos fiscales. */
  efecto: { iva: boolean; isr: boolean } | null;
}

export interface RevisionDelUmbral {
  bancarizacion: BancarizacionPorRevisar;
  tipoDeRespaldo: TipoDeRespaldo;
  politica: AvisoDelUmbral;
  confirmado: boolean;
}

export interface ResultadoDelUmbral {
  /** Lo que queda anotado en la compensación; `null` si no hubo aviso del umbral. */
  avisoDelUmbral: AvisoDelUmbral | null;
  avisos: string[];
}

export const NOTA_DE_RESPALDO =
  'Compensar no es pagar por banco: sin escritura pública, la SAT podría rechazar el gasto o el crédito del IVA de lo compensado. Consulte a su contador.';

const DATOS_FISCALES =
  'Complete los datos fiscales de la empresa en Libro de compras para saber si esta compensación afecta el gasto o el crédito fiscal.';

const loQuePodriaRechazar = (efecto: BancarizacionPorRevisar['efecto']): string => {
  if (efecto === null) return 'el gasto o el crédito del IVA';
  if (efecto.iva && efecto.isr) return 'el gasto y el crédito del IVA';
  return efecto.iva ? 'el crédito del IVA' : 'el gasto';
};

function textoDelAviso(motivo: string, efecto: BancarizacionPorRevisar['efecto']): string {
  const porque = motivo.charAt(0).toUpperCase() + motivo.slice(1);
  return `${porque}. Compensar no es pagar por banco. Sin escritura pública, la SAT podría rechazar ${loQuePodriaRechazar(efecto)}. Consulte a su contador antes de firmar, o páguense por banco.`;
}

/** Con escritura pública, o si la empresa no pierde nada según su régimen. */
function noHayNadaQueAvisar({ bancarizacion: { efecto }, tipoDeRespaldo }: RevisionDelUmbral): boolean {
  return tipoDeRespaldo === 'escritura_publica' || (efecto !== null && !efecto.iva && !efecto.isr);
}

/**
 * Con escritura pública, o si según su régimen la empresa no pierde nada, no hay aviso. Sin llegar al umbral solo va la
 * nota de respaldo. Al llegar, se avisa y se pide confirmar, o se rechaza si la empresa así lo configuró; sin datos
 * fiscales nunca se rechaza.
 * @throws UmbralPorConfirmar, CompensacionBloqueadaPorElUmbral
 */
export function revisarElUmbral(revision: RevisionDelUmbral): ResultadoDelUmbral {
  const { bancarizacion, politica, confirmado } = revision;
  const { motivo, efecto } = bancarizacion;
  if (noHayNadaQueAvisar(revision)) return { avisoDelUmbral: null, avisos: [] };
  if (motivo === null) return { avisoDelUmbral: null, avisos: [NOTA_DE_RESPALDO] };
  const texto = textoDelAviso(motivo, efecto);
  if (efecto !== null && politica === 'bloquear') throw new CompensacionBloqueadaPorElUmbral(texto);
  const avisos = efecto === null ? [texto, DATOS_FISCALES] : [texto];
  if (!confirmado) throw new UmbralPorConfirmar(avisos.join(' '));
  return { avisoDelUmbral: 'avisar', avisos };
}
