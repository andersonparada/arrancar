import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import { claseDeLaLinea } from '../anulaciones-de-lo-recogido.js';
import type { CandidataDeContraria } from '../partida-contraria.js';
import type { EventoParaRegla, LineaPlanificada, PartidaPlanificada } from '../plan-de-hecho.js';
import { candidatasDeLoRegistrado, contraLaPuente, opuestaContraLaPuente } from '../recogida-de-lo-registrado.js';

/**
 * Saldos de Planilla que el contador puso en su partida de apertura (ningún módulo los informa): lo que viene después
 * (pagar otra vez, descontar, liquidar el retiro) usa esas mismas cuentas, así que se quitan de ellas (CT-ORI-p).
 */
const CUENTAS_DEL_CONTADOR: ReadonlySet<RolDeCuenta> = new Set<RolDeCuenta>([
  'sueldos_por_pagar',
  'cuotas_de_seguridad_social_por_pagar',
  'isr_de_asalariados_por_pagar',
  'retenciones_a_terceros_por_pagar',
  'provision_cuotas_omitidas',
  'cuentas_por_cobrar_a_empleados',
  'prestamos_y_deudas_de_empleados',
  'efectivo_para_planilla',
]);

const CAJA_QUE_PAGO =
  'Se salda contra la caja si el dinero volvió después del inicio o si la apertura ya la traía rebajada. Si nunca salió ' +
  'y la caja se tomó por conteo, contra la cuenta de patrimonio usada en la apertura o contra ajustes de ejercicios ' +
  'anteriores';

const CAJA_QUE_RECIBIO =
  'Se salda contra la caja si el dinero se devolvió después del inicio o si la apertura ya la traía sumada. Si nunca ' +
  'entró y la caja se tomó por conteo, contra la cuenta de patrimonio usada en la apertura o contra ajustes de ' +
  'ejercicios anteriores';

const COSTO_DE_MANO_DE_OBRA =
  'Se salda contra la cuenta donde quedó ese costo (siembra, producto, inventario o costo) o, si ya pasó a resultados ' +
  'de otro ejercicio, contra ajustes de ejercicios anteriores';

const OTRO_INGRESO =
  'Se salda contra Otros ingresos o la cuenta que lo recibió; si es de otro ejercicio, contra ajustes de ejercicios ' +
  'anteriores';

const TEXTOS: Partial<Record<RolDeCuenta, string>> = {
  mano_de_obra_de_produccion: COSTO_DE_MANO_DE_OBRA,
  mano_de_obra_por_asignar: COSTO_DE_MANO_DE_OBRA,
  especie_entregada_al_personal: 'Se salda contra la cuenta que se abonó al entregarla',
  recuperacion_de_danos: OTRO_INGRESO,
};

export interface AnulacionDePlanilla {
  evento: EventoParaRegla;
  despuesDeArmar: boolean;
  /** Lo que se anula se registró con la apertura ya armada y el rearme anuló su partida: el contador no lo puso. */
  registradoTarde: boolean;
}

function textoDe(rol: RolDeCuenta, nombre: string): string | undefined {
  if (rol !== 'caja_general_de_planilla') return TEXTOS[rol];
  return nombre === 'planilla.abono_anulado' ? CAJA_QUE_RECIBIO : CAJA_QUE_PAGO;
}

/** La línea de una cuenta del contador va a su cuenta; la de un embargo conserva su descripción y su reserva. */
function enSuCuenta(candidata: CandidataDeContraria, original: LineaPlanificada): CandidataDeContraria {
  if (!original.reserva) return { ...candidata, enSuCuenta: true };
  return { ...candidata, enSuCuenta: true, linea: { ...candidata.linea, descripcion: original.descripcion } };
}

function candidataDe(
  candidata: CandidataDeContraria,
  { original, anulacion }: { original: LineaPlanificada; anulacion: AnulacionDePlanilla },
): CandidataDeContraria {
  const { evento, despuesDeArmar } = anulacion;
  // Lo que su módulo olvidó en todos los cortes (provisiones, cheque sin inverso) la apertura que se arme no lo trae.
  if (!despuesDeArmar && claseDeLaLinea(evento, original.rol) === 'retroactiva') return contraLaPuente(candidata);
  if (CUENTAS_DEL_CONTADOR.has(original.rol)) return enSuCuenta(candidata, original);
  const descripcion = textoDe(original.rol, evento.nombre);
  return descripcion ? { ...candidata, porRegularizar: { ...candidata.porRegularizar, descripcion } } : candidata;
}

/** De lo registrado tarde solo queda el movimiento del banco que Bancos cuenta hasta su inverso, contra la transitoria. */
function soloElBanco(candidatas: readonly CandidataDeContraria[], evento: EventoParaRegla): CandidataDeContraria[] {
  if (claseDeLaLinea(evento, 'cuenta_bancaria') === 'retroactiva') return [];
  return candidatas
    .filter(({ linea }) => linea.rol === 'cuenta_bancaria')
    .flatMap((banco) => [banco, opuestaContraLaPuente(banco)]);
}

/** Las líneas que quitan lo que la apertura trajo de Planilla; vacías, no hay nada que quitar. */
export function candidatasDePlanilla(
  partidas: readonly PartidaPlanificada[],
  anulacion: AnulacionDePlanilla,
): CandidataDeContraria[] {
  const candidatas = candidatasDeLoRegistrado(partidas, { destino: 'planilla', desligado: false });
  if (anulacion.registradoTarde && !anulacion.despuesDeArmar) return soloElBanco(candidatas, anulacion.evento);
  const originales = partidas.flatMap(({ lineas }) => lineas);
  return candidatas.map((candidata, indice) => candidataDe(candidata, { original: originales[indice]!, anulacion }));
}
