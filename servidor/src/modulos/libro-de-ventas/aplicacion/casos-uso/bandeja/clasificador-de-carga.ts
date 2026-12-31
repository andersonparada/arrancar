import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { DteEmitido, type DatosDelDte } from '../../../dominio/bandeja/dte-emitido.js';
import type { FilaDelDte } from '../../dte/lector-de-dte-sat.js';
import type { DteEmitidoDto } from '../../dto/dte-emitido.dto.js';
import type { ClientePorNit } from '../../puertos/puertos-de-la-bandeja.js';
import { dtoDeDteEmitido } from './dto-de-dte-emitido.js';

/** Lo que ya se sabe de la bandeja y del libro antes de decidir qué hacer con cada fila del archivo. */
export interface ConocimientoPrevio {
  empresaId: string;
  loteId: string;
  /** La fecha de inicio de la empresa: lo anterior va como saldo inicial, no al libro. */
  fechaDeInicio: string | null;
  existentes: ReadonlyMap<string, DteEmitido>;
  /** Autorización → documento de esta empresa que la ocupa. */
  documentosQueOcupan: ReadonlyMap<string, string>;
  registradasEnOtraEmpresa: ReadonlySet<string>;
  /** Autorización de una rechazada ya sustituida → «serie-número» de la sustituta. */
  sustituidas: ReadonlyMap<string, string>;
  usuarioId: string;
  clientesPorNit: ReadonlyMap<string, ClientePorNit>;
}

/** Una fila que ya estaba y cambió: la fila con sus datos nuevos, cómo estaba y qué campos cambiaron. */
export interface FilaActualizada {
  fila: DteEmitido;
  anterior: DteEmitidoDto;
  campos: string[];
}

/** Qué hará la carga con cada fila válida del archivo. */
export interface PlanDeCarga {
  nuevas: DteEmitido[];
  actualizadas: FilaActualizada[];
  sinCambio: DteEmitido[];
  /** Filas que llegaron anuladas en la SAT o pasaron a anuladas en esta carga. */
  anuladasEnLaSat: number;
  /** Anuladas en la SAT que ya están registradas aquí y siguen vigentes en el libro: el usuario debe anularlas. */
  anuladasYaRegistradas: number;
  bloqueadas: number;
}

const CLAVES_DE_LA_SAT = [
  'tipoDte',
  'serie',
  'numero',
  'fechaEmision',
  'nitEmisor',
  'codigoDeEstablecimiento',
  'tipoDeIdentificacion',
  'nitReceptor',
  'nombreReceptor',
  'total',
  'iva',
  'otrosImpuestos',
  'otrosImpuestosDetalle',
  'moneda',
  'estadoSat',
  'anuladoEnLaSatEl',
] as const satisfies readonly (keyof DatosDelDte)[];

/** Los datos de la SAT que cambiaron entre lo guardado y lo que trae el archivo (sin la fila original). */
function camposQueCambian(guardado: DatosDelDte, nuevo: DatosDelDte): string[] {
  return CLAVES_DE_LA_SAT.filter((clave) => JSON.stringify(guardado[clave]) !== JSON.stringify(nuevo[clave]));
}

/** Registrada si el libro ya la tiene; si no, bloqueada por su motivo (compra, otra empresa, anterior al inicio). */
function situarFila(fila: DteEmitido, conocimiento: ConocimientoPrevio): void {
  const datos = fila.instantanea();
  const documentoId = conocimiento.documentosQueOcupan.get(datos.autorizacionFel);
  if (documentoId) fila.registrar(documentoId);
  else if (fila.esUnaCompra) fila.bloquear('factura_especial_de_compra');
  else if (conocimiento.registradasEnOtraEmpresa.has(datos.autorizacionFel))
    fila.bloquear('registrado_en_otra_empresa');
  else if (conocimiento.fechaDeInicio !== null && datos.fechaEmision < conocimiento.fechaDeInicio) {
    fila.bloquear('anterior_a_la_fecha_de_inicio');
  }
}

/** La rechazada que llega después de sustituida entra descartada, nunca como pendiente. */
function apartarLaSustituida(fila: DteEmitido, { sustituidas, usuarioId }: ConocimientoPrevio): void {
  const sustituta = sustituidas.get(fila.instantanea().autorizacionFel);
  if (sustituta && fila.estado === 'pendiente') {
    fila.descartarPorSustitucion(sustituta, { por: usuarioId, en: new Date() });
  }
}

function filaNueva(datos: DatosDelDte, conocimiento: ConocimientoPrevio): DteEmitido {
  const cliente = datos.tipoDeIdentificacion === 'cf' ? undefined : conocimiento.clientesPorNit.get(datos.nitReceptor);
  const fila = DteEmitido.crear({
    empresaId: Identificador.desde<'Empresa'>(conocimiento.empresaId),
    loteId: conocimiento.loteId,
    datos,
    borrador: { clienteId: cliente?.activo ? cliente.id : null },
  });
  situarFila(fila, conocimiento);
  apartarLaSustituida(fila, conocimiento);
  return fila;
}

/** Clasifica una fila ya guardada: sin cambio, o actualizada con lo que cambió. */
function clasificarExistente(existente: DteEmitido, datos: DatosDelDte, plan: PlanDeCarga & { loteId: string }): void {
  const anterior = dtoDeDteEmitido(existente);
  const campos = camposQueCambian(existente.instantanea(), datos);
  if (campos.length === 0) {
    plan.sinCambio.push(existente);
    return;
  }
  const pasaAAnulada = datos.estadoSat === 'anulado' && existente.instantanea().estadoSat === 'vigente';
  existente.actualizarDatosDeLaSat(datos, plan.loteId);
  plan.actualizadas.push({ fila: existente, anterior, campos });
  if (pasaAAnulada) {
    plan.anuladasEnLaSat++;
    if (existente.estado === 'registrado') plan.anuladasYaRegistradas++;
  }
}

/** Una fila que el archivo trae por primera vez: se cuenta si llegó bloqueada o anulada en la SAT. */
function agregarNueva(datos: DatosDelDte, plan: PlanDeCarga, conocimiento: ConocimientoPrevio): void {
  const nueva = filaNueva(datos, conocimiento);
  plan.nuevas.push(nueva);
  if (nueva.estado === 'bloqueado') plan.bloqueadas++;
  if (datos.estadoSat !== 'anulado') return;
  plan.anuladasEnLaSat++;
  if (nueva.estado === 'registrado') plan.anuladasYaRegistradas++;
}

/**
 * Decide qué hace la carga con cada fila válida: crearla (`pendiente`, `registrado` si el libro de esta empresa ya
 * ocupa la autorización, o `bloqueado`), actualizar sus datos de la SAT si cambiaron (lo normal: pasó a anulada), o
 * dejarla como está.
 */
export function clasificarCarga(filas: readonly FilaDelDte[], conocimiento: ConocimientoPrevio): PlanDeCarga {
  const plan: PlanDeCarga & { loteId: string } = {
    loteId: conocimiento.loteId,
    nuevas: [],
    actualizadas: [],
    sinCambio: [],
    anuladasEnLaSat: 0,
    anuladasYaRegistradas: 0,
    bloqueadas: 0,
  };
  for (const { datos } of filas) {
    const existente = conocimiento.existentes.get(datos.autorizacionFel);
    if (existente) clasificarExistente(existente, datos, plan);
    else agregarNueva(datos, plan, conocimiento);
  }
  const { loteId: _loteId, ...resultado } = plan;
  return resultado;
}
