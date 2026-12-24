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

const errorPorAutorizar: AvisoDePago = {
  codigo: 'error_de_registro_por_autorizar',
  detalle:
    'Se pidió terminar por error de registro un embargo de alguien de esta planilla y falta que otra persona lo ' +
    'autorice: lo que esta planilla le retenga puede quedar frenado',
};

const yaLevantada = (personas: readonly string[]): AvisoDePago => ({
  codigo: 'orden_levantada_vigente',
  detalle:
    `El juzgado levantó un embargo de ${personas.join(' y ')} y la orden sigue vigente: esta planilla todavía le ` +
    'retiene. Termine la orden, o pídalo, y vuelva a calcular',
});

const nombrada = (personas: readonly string[]): AvisoDePago => ({
  codigo: 'orden_nombrada_en_levantamiento',
  detalle:
    `Un levantamiento registrado en otra orden nombra también un embargo de ${personas.join(' y ')} que sigue ` +
    'vigente: esta planilla todavía le retiene. Revise sus resoluciones; si el juzgado levantó también este, ' +
    'regístrelo en esa orden, termínela y vuelva a calcular',
});

/**
 * Lo que se avisa al calcular y antes de aprobar para no retener de más: un levantamiento por autorizar, o uno cuya fecha
 * ya llegó con la orden todavía vigente (registrado en ella, o en otra que la nombra). Quien no ve embargos recibe un solo texto neutro, sin nombre, cantidad ni la
 * palabra embargo (§43.6).
 */
export async function avisosDeLevantamientos(
  descuentos: CierreDeDescuentos,
  { planillaId, hoy, verEmbargos }: Consulta,
): Promise<AvisoDePago[]> {
  const pendiente = await descuentos.hayLevantamientoPorAutorizar(planillaId);
  const porError = await descuentos.hayErrorDeRegistroPorAutorizar(planillaId);
  const personas = await descuentos.personasConOrdenLevantada(planillaId, hoy);
  const enOtra = await descuentos.personasNombradasEnOtroLevantamiento(planillaId, hoy);
  const avisos = [
    ...(pendiente ? [porAutorizar] : []),
    ...(porError ? [errorPorAutorizar] : []),
    ...(personas.length > 0 ? [yaLevantada(personas)] : []),
    ...(enOtra.length > 0 ? [nombrada(enOtra)] : []),
  ];
  return avisos.length === 0 || verEmbargos === true ? avisos : [NEUTRO];
}
