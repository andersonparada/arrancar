import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ReglaDeAccion } from '../../../dominio/acciones-autorizables.js';
import {
  MovimientoDeCaja,
  type DatosParaRegistrarMovimiento,
  type PropiedadesDeMovimiento,
} from '../../../dominio/movimiento-de-caja.js';
import type { ClaseDeMedio } from '../../../dominio/esperado-del-turno.js';
import { MovimientoInvalido } from '../../../dominio/errores-de-movimientos.js';
import { PERMISO_DE_CONFIRMAR } from '../../../dominio/reglas-de-movimientos.js';
import type { Turno } from '../../../dominio/turno.js';
import type { MovimientoDeCajaDto } from '../../dto/movimiento.dto.js';
import { CORRELATIVO_DE_MOVIMIENTOS, type DependenciasDeMovimientos } from './dependencias-de-movimientos.js';

/** Un ingreso por tránsito no lleva autorización, textos, foto ni clave de idempotencia. */
const SIN_DETALLES = {
  autorizacionId: null,
  descripcion: null,
  referencia: null,
  fotoArchivoId: null,
  claveDeIdempotencia: null,
} as const;

/** Confirmar o rechazar lo que está en tránsito: lo hace otra persona, salvo en un negocio de una sola. */
const REGLA_DE_CONFIRMAR: ReglaDeAccion = { permiso: PERMISO_DE_CONFIRMAR, soloOtraPersona: false, esAnulacion: false };

/** Un movimiento bloqueado para resolverlo, tal como estaba antes. */
export interface MovimientoPorResolver {
  movimiento: MovimientoDeCaja;
  propias: PropiedadesDeMovimiento;
  anterior: MovimientoDeCajaDto;
}

/** @throws RecursoNoEncontrado si el movimiento no existe o el operador no ve su caja. */
export async function cargarParaResolver(
  dependencias: DependenciasDeMovimientos,
  movimientoId: string,
): Promise<MovimientoPorResolver> {
  const movimiento = await dependencias.movimientos.bloquear(movimientoId);
  if (!movimiento) throw new RecursoNoEncontrado('El movimiento');
  const anterior = await dependencias.consultas.obtener(movimientoId);
  return { movimiento, propias: { ...movimiento.instantanea() }, anterior };
}

/**
 * Quien registró un depósito o traslado no lo confirma solo si hay otra persona que pueda hacerlo (§5.5).
 * @throws AutoaprobacionNoPermitida o AutoaprobacionBloqueada si corresponde que lo haga otra persona.
 */
export async function exigirOtraPersona(
  dependencias: DependenciasDeMovimientos,
  operador: Operador,
  por: MovimientoPorResolver,
): Promise<void> {
  if (por.anterior.creadoPor !== operador.usuarioId) return;
  const caja = await dependencias.cajas.obtener(por.propias.cajaId);
  await dependencias.autorizantes.exigirQueSePuedaAutoaprobar({ operador, caja, regla: REGLA_DE_CONFIRMAR });
}

/**
 * El ingreso que refleja lo que estaba en tránsito en el turno abierto que lo recibe: el reflejo de un traslado aceptado o
 * lo que vuelve a la caja de origen cuando se rechaza. Queda ligado al movimiento de origen.
 * @throws MovimientoInvalido si el medio ya no existe.
 */
export async function ingresoPorTransito(
  dependencias: DependenciasDeMovimientos,
  operador: Operador,
  datos: { destino: Turno; origen: PropiedadesDeMovimiento },
): Promise<MovimientoDeCaja> {
  const { catalogo, correlativos, reloj } = dependencias;
  const medio = await catalogo.medio(datos.origen.medioId);
  if (!medio) throw new MovimientoInvalido('El medio de pago ya no existe.', 'medioId');
  const numeracion = await correlativos.siguiente(CORRELATIVO_DE_MOVIMIENTOS, await reloj.hoy(operador));
  const conceptoId = await catalogo.conceptoDeTransito();
  return MovimientoDeCaja.registrar(
    datosDelIngreso({ ...datos, ...numeracion, conceptoId, claseDelMedio: medio.clase }),
  );
}

interface DatosDelIngreso {
  destino: Turno;
  origen: PropiedadesDeMovimiento;
  numero: number;
  anio: number;
  conceptoId: string;
  claseDelMedio: ClaseDeMedio;
}

function datosDelIngreso({ destino, origen, numero, anio, conceptoId, claseDelMedio }: DatosDelIngreso) {
  const { empresaId, id, cajaId } = destino.instantanea();
  const datos: DatosParaRegistrarMovimiento = {
    empresaId,
    turnoId: id.valor,
    cajaId,
    numero,
    anioDeNumero: anio,
    tipo: 'ingreso',
    medioId: origen.medioId,
    montoEnCentavos: origen.montoEnCentavos,
    conceptoId,
    movimientoRelacionadoId: origen.id.valor,
    claseDelMedio,
    tipoDelConcepto: 'ingreso',
    topeDeGastoEnCentavos: 0,
    ...SIN_DETALLES,
  };
  return datos;
}
