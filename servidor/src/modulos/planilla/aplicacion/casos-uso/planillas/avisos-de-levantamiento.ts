import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { CierreDeDescuentos } from '../../puertos/puertos-de-descuentos.js';

interface Consulta {
  planillaId: string;
  hoy: string;
  verEmbargos: boolean | undefined;
}

const NEUTRO: AvisoDePago = {
  codigo: 'descuentos_por_revisar',
  detalle: 'Hay descuentos por revisar; pida a quien los administra',
};

const porAutorizar: AvisoDePago = {
  codigo: 'levantamiento_por_autorizar',
  detalle: 'Hay un levantamiento de embargo por autorizar de alguien de esta planilla: puede retener de más',
};

const yaLevantada = (personas: readonly string[]): AvisoDePago => ({
  codigo: 'orden_levantada_vigente',
  detalle:
    `El juzgado levantó un embargo de ${personas.join(' y ')} y la orden sigue vigente: esta planilla todavía le ` +
    'retiene. Termine la orden, o pídalo, y vuelva a calcular',
});

/**
 * Lo que se avisa al calcular y antes de aprobar para no retener de más: un levantamiento por autorizar, o uno cuya fecha
 * ya llegó con la orden todavía vigente. Quien no ve embargos recibe un solo texto neutro, sin nombre, cantidad ni la
 * palabra embargo (§43.6).
 */
export async function avisosDeLevantamientos(
  descuentos: CierreDeDescuentos,
  { planillaId, hoy, verEmbargos }: Consulta,
): Promise<AvisoDePago[]> {
  const pendiente = await descuentos.hayLevantamientoPorAutorizar(planillaId);
  const personas = await descuentos.personasConOrdenLevantada(planillaId, hoy);
  if (!pendiente && personas.length === 0) return [];
  if (verEmbargos !== true) return [NEUTRO];
  return [...(pendiente ? [porAutorizar] : []), ...(personas.length > 0 ? [yaLevantada(personas)] : [])];
}
