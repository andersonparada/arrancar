import { accionesDeMovimiento, moduloMarcado, type HechosDeUnMovimiento } from '../aplicacion/acciones-posibles.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import { resumirSinClasificar } from '../aplicacion/calculo-de-reporte-de-movimientos.js';
import type { FiltroDeMovimientos, MovimientoDto, ResumenDeSinClasificar } from '../aplicacion/dto/movimiento.dto.js';
import type { ConsultasMovimientos, SaldoPrincipalDeLaCuenta } from '../aplicacion/puertos/consultas-movimientos.js';
import type { RepositorioMovimientos } from '../aplicacion/puertos/repositorio-movimientos.js';
import { deCentavos } from '../dominio/centavos.js';
import { Movimiento, type MovimientoId } from '../dominio/movimiento.js';
import { CONCEPTO_SIN_CLASIFICAR, claveDeSistemaDe, nombreDelConceptoDePrueba } from './conceptos-de-prueba.js';

export { PoliticaDeMismaFechaFija, PoliticaDeSobregiroFija } from './politicas-fijas-de-prueba.js';

const copia = (movimiento: Movimiento) => Movimiento.reconstruir(movimiento.instantanea());

/** Lo que en la base de datos se consulta de la cuenta (conciliaciones), para calcular qué acciones caben. */
interface HechosDeLaCuenta {
  mesConciliado: boolean;
  cuentaConConciliaciones: boolean;
}

function hechosDe(
  movimiento: Movimiento,
  conciliacionId: string | null,
  cuenta: HechosDeLaCuenta,
): HechosDeUnMovimiento {
  const { tipo, saldoInicial, transferenciaId, parteDeApertura } = movimiento.instantanea();
  return {
    tipo,
    saldoInicial,
    parteDeApertura,
    esDeTransferencia: transferenciaId !== null,
    marcadoEnConciliacion: conciliacionId !== null,
    anulado: movimiento.estaAnulado,
    revertido: movimiento.estaRevertido,
    esInverso: movimiento.esInverso,
    esDeOtroModulo: movimiento.instantanea().moduloDeOrigen !== null,
    claveDelConcepto: claveDeSistemaDe(movimiento.instantanea().conceptoId),
    ...cuenta,
  };
}

function aDto(movimiento: Movimiento, conciliacionId: string | null, cuenta: HechosDeLaCuenta): MovimientoDto {
  const { id, empresaId: _empresaId, anuladoEn, revertidoEn, revierteAId, ...datos } = movimiento.instantanea();
  const hechos = hechosDe(movimiento, conciliacionId, cuenta);
  return {
    ...datos,
    id: id.valor,
    anuladoEn: anuladoEn?.toISOString() ?? null,
    revertidoEn: revertidoEn?.toISOString() ?? null,
    revierteAId: revierteAId ?? null,
    conceptoNombre: nombreDelConceptoDePrueba(datos.conceptoId),
    cuentaBancariaNombre: null,
    terceroNombre: null,
    chequeId: null,
    numeroDeCheque: null,
    conciliacionId,
    desglose: [],
    cuotas: [],
    ligas: [],
    marcadaParaModulo: moduloMarcado(hechos),
    ...accionesDeMovimiento(hechos),
  };
}

const cumpleLaClase = (clase: FiltroDeMovimientos['clase'], dto: MovimientoDto) => {
  if (clase === 'saldosIniciales') return dto.saldoInicial;
  if (clase === 'notas') return dto.tipo !== 'cheque' && !dto.saldoInicial && !dto.transferenciaId;
  return true;
};

const cumpleElConcepto = (conceptoId: string | undefined, dto: MovimientoDto) =>
  !conceptoId || dto.conceptoId === conceptoId;

const cumple =
  ({ cuentaBancariaId, desde, hasta, clase, conceptoId }: FiltroDeMovimientos) =>
  (dto: MovimientoDto) =>
    cumpleElConcepto(conceptoId, dto) &&
    (!cuentaBancariaId || dto.cuentaBancariaId === cuentaBancariaId) &&
    (!desde || dto.fecha >= desde) &&
    (!hasta || dto.fecha <= hasta) &&
    cumpleLaClase(clase, dto);

/** Guarda los movimientos en memoria y responde tanto de repositorio como de consultas. */
export class MovimientosEnMemoria implements RepositorioMovimientos, ConsultasMovimientos {
  private readonly registros = new Map<string, Movimiento>();
  /** Las cuentas que las pruebas dan por inactivas; las demás existen y están activas. */
  readonly cuentasInactivas = new Set<string>();
  /** Fecha fija que las pruebas dan como conciliada hasta; `null` si ninguna cuenta tiene conciliaciones cerradas. */
  fechaConciliadaHasta: string | null = null;
  /** Movimiento → conciliación donde las pruebas lo dan por marcado; lo que falte, sin marcar. */
  readonly marcadosEnConciliacion = new Map<string, string>();
  /** Las conciliaciones de `marcadosEnConciliacion` que las pruebas dan por autorizadas. */
  readonly conciliacionesAutorizadas = new Set<string>();
  /** Movimientos que las pruebas dan por con reparto por concepto (CP4); lo que falte, sin reparto. */
  readonly conDesglose = new Set<string>();
  /** Cuentas que las pruebas dan por con alguna conciliación (aunque no esté autorizada). */
  readonly cuentasConConciliaciones = new Set<string>();

  /** Una copia, como la base de datos: lo que el caso de uso cambie no cuenta hasta que lo guarde. */
  async buscar(id: MovimientoId): Promise<Movimiento | null> {
    const guardado = this.registros.get(id.valor);
    return guardado ? copia(guardado) : null;
  }

  bloquear = (id: MovimientoId) => this.buscar(id);

  /** Movimientos que las pruebas dan por marcados en la primera conciliación de su cuenta. */
  readonly marcadosEnLaPrimera = new Set<string>();

  marcadoEnLaPrimeraConciliacion = async (id: string) => this.marcadosEnLaPrimera.has(id);

  async buscarInversoDe(id: MovimientoId): Promise<Movimiento | null> {
    const inverso = [...this.registros.values()].find((m) => m.instantanea().revierteAId === id.valor);
    return inverso ? copia(inverso) : null;
  }

  async agregar(movimiento: Movimiento): Promise<void> {
    this.registros.set(movimiento.id.valor, copia(movimiento));
  }

  async guardar(movimiento: Movimiento): Promise<void> {
    this.registros.set(movimiento.id.valor, copia(movimiento));
  }

  async eliminar(id: MovimientoId): Promise<void> {
    this.registros.delete(id.valor);
  }

  async listar(filtro: FiltroDeMovimientos): Promise<MovimientoDto[]> {
    const dtos = [...this.registros.values()].map((m) => this.aDtoMarcado(m)).filter(cumple(filtro));
    return dtos.sort((a, b) => b.fecha.localeCompare(a.fecha));
  }

  async listarAscendente(filtro: FiltroDeMovimientos): Promise<MovimientoDto[]> {
    const dtos = [...this.registros.values()].map((m) => this.aDtoMarcado(m)).filter(cumple(filtro));
    return dtos.sort((a, b) => a.fecha.localeCompare(b.fecha));
  }

  async obtener(movimientoId: string): Promise<MovimientoDto> {
    const movimiento = this.registros.get(movimientoId);
    if (!movimiento) throw new RecursoNoEncontrado('El movimiento');
    return this.aDtoMarcado(movimiento);
  }

  /** En memoria, todo lo elegido existe. */
  async exigirReferencias(): Promise<void> {}

  async cuentaEstaActiva(cuentaBancariaId: string): Promise<boolean> {
    return !this.cuentasInactivas.has(cuentaBancariaId);
  }

  /** Las tarjetas de crédito que las pruebas dan de alta, con su límite; las demás cuentas son monetarias. */
  readonly tarjetas = new Map<string, string | null>();
  /** La moneda de las cuentas que las pruebas dan en moneda extranjera; las demás son en quetzales. */
  readonly monedas = new Map<string, string>();
  perfilDe = async (id: string): ReturnType<ConsultasMovimientos['perfilDe']> => ({
    tipo: this.tarjetas.has(id) ? 'tarjeta_de_credito' : 'monetaria',
    moneda: this.monedas.get(id) ?? 'GTQ',
    limiteDeCredito: this.tarjetas.get(id) ?? null,
  });

  async saldoDe(cuentaBancariaId: string): Promise<string> {
    const efectos = this.deLaCuenta(cuentaBancariaId).map((movimiento) => movimiento.efectoEnCentavos);
    return deCentavos(efectos.reduce((suma, efecto) => suma + efecto, 0));
  }

  tieneCabeceraDeSaldoInicial = async (): Promise<boolean> => false;

  async saldoPrincipalDe(cuentaBancariaId: string, excluir?: string): Promise<SaldoPrincipalDeLaCuenta | null> {
    const inicial = this.vigentes(cuentaBancariaId, excluir).find((dto) => dto.saldoInicial);
    const parte = inicial?.parteDeApertura === 'saldo_del_banco' ? 'saldo_del_banco' : 'saldo_global';
    return inicial ? { parte, fecha: inicial.fecha } : null;
  }

  async fechaMasAntigua(cuentaBancariaId: string, excluir?: string): Promise<string | null> {
    return (
      this.vigentes(cuentaBancariaId, excluir)
        .map((dto) => dto.fecha)
        .sort()[0] ?? null
    );
  }

  conciliadaHasta = async (_cuentaBancariaId: string) => this.fechaConciliadaHasta;

  marcadoEnConciliacionAutorizada = async (id: string) =>
    this.conciliacionesAutorizadas.has(this.marcadosEnConciliacion.get(id) ?? '');

  /** Los dobles no concilian: ninguna marca pertenece a un mes autorizado. */
  mesesConciliados = async (): ReturnType<ConsultasMovimientos['mesesConciliados']> => new Map();

  async saldoAlFinDe(cuentaBancariaId: string, fecha: string): Promise<string> {
    const efectos = this.vigentes(cuentaBancariaId)
      .filter((dto) => dto.fecha <= fecha)
      .map((dto) => this.registros.get(dto.id)!.efectoEnCentavos);
    return deCentavos(efectos.reduce((suma, efecto) => suma + efecto, 0));
  }

  async resumenDeSinClasificar(filtro: FiltroDeMovimientos): Promise<ResumenDeSinClasificar> {
    const pendientes = [...this.registros.values()]
      .map((m) => this.aDtoMarcado(m))
      .filter(cumple({ ...filtro, conceptoId: undefined }))
      .filter((dto) => dto.conceptoId === CONCEPTO_SIN_CLASIFICAR && !dto.revierteAId && !dto.anuladoEn);
    return resumirSinClasificar(pendientes);
  }

  async chequesPosfechados(cuentaBancariaId: string, despuesDe: string): Promise<string> {
    const efectos = this.deLaCuenta(cuentaBancariaId)
      .filter((m) => m.instantanea().tipo === 'cheque' && m.instantanea().fecha > despuesDe)
      .filter((m) => !m.estaAnulado && !m.estaRevertido)
      .map((m) => -m.efectoEnCentavos);
    return deCentavos(efectos.reduce((suma, efecto) => suma + efecto, 0));
  }

  async vigentesEntre(cuentaBancariaId: string, desde: string, hasta: string): Promise<MovimientoDto[]> {
    return this.vigentes(cuentaBancariaId).filter((dto) => dto.fecha >= desde && dto.fecha <= hasta);
  }

  private deLaCuenta(cuentaBancariaId: string): Movimiento[] {
    return [...this.registros.values()].filter((m) => m.instantanea().cuentaBancariaId === cuentaBancariaId);
  }

  private vigentes(cuentaBancariaId: string, excluir?: string): MovimientoDto[] {
    return this.deLaCuenta(cuentaBancariaId)
      .filter((m) => !m.estaAnulado && m.id.valor !== excluir)
      .map((m) => this.aDtoMarcado(m));
  }

  /** Qué se puede hacer con el movimiento, como lo calcularía la consulta real; para los dobles de cheques y transferencias. */
  hechosDe(movimientoId: string): HechosDeUnMovimiento {
    const movimiento = this.registros.get(movimientoId);
    if (!movimiento) throw new RecursoNoEncontrado('El movimiento');
    const marcado = this.marcadosEnConciliacion.get(movimientoId) ?? null;
    return hechosDe(movimiento, marcado, this.hechosDeLaCuenta(movimiento));
  }

  /** La condición «para abono en cuenta» del movimiento; para el doble de cheques. */
  paraAbonoEnCuentaDe(movimientoId: string): boolean {
    return this.registros.get(movimientoId)?.instantanea().paraAbonoEnCuenta ?? false;
  }

  private aDtoMarcado(movimiento: Movimiento): MovimientoDto {
    const conciliacionId = this.marcadosEnConciliacion.get(movimiento.id.valor) ?? null;
    const dto = aDto(movimiento, conciliacionId, this.hechosDeLaCuenta(movimiento));
    if (!this.conDesglose.has(dto.id)) return dto;
    return { ...dto, desglose: [{ conceptoId: dto.conceptoId, concepto: dto.conceptoNombre, monto: dto.monto }] };
  }

  private hechosDeLaCuenta(movimiento: Movimiento): HechosDeLaCuenta {
    const { fecha, cuentaBancariaId } = movimiento.instantanea();
    const conciliada = this.fechaConciliadaHasta;
    return {
      mesConciliado: conciliada !== null && fecha <= conciliada,
      cuentaConConciliaciones: conciliada !== null || this.cuentasConConciliaciones.has(cuentaBancariaId),
    };
  }
}
