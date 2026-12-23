import { accionesDeCheque, type AccionesDeCheque } from '../aplicacion/acciones-de-cheque.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { ChequeDto, ChequeListadoDto, FiltroDeChequesDeLaEmpresa } from '../aplicacion/dto/cheque.dto.js';
import type { MovimientoDto } from '../aplicacion/dto/movimiento.dto.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { ModulosDeOrigen } from '../aplicacion/puertos/modulos-de-origen.js';
import type { ConsultasCheques } from '../aplicacion/puertos/consultas-cheques.js';
import type { LimiteDeChequera } from '../aplicacion/puertos/limite-de-chequera.js';
import type { RepositorioCheques } from '../aplicacion/puertos/repositorio-cheques.js';
import { avisoDeAnulacion, Cheque, type ChequeId, type PropiedadesDeCheque } from '../dominio/cheque.js';
import type { ChequerasEnMemoria } from './dobles-de-chequeras.js';
import type { MovimientosEnMemoria } from './dobles-de-movimientos.js';

const SIN_APERTURA_NI_ORIGEN = { parteDeApertura: null, moduloDeOrigen: null, ligas: [] };

const copia = (cheque: Cheque) => Cheque.reconstruir(cheque.instantanea());

function aDto(cheque: Cheque, acciones: AccionesDeCheque, paraAbonoEnCuenta: boolean): ChequeDto {
  const { id, empresaId: _empresaId, anuladoEn, impresoEn, ...datos } = cheque.instantanea();
  return {
    ...datos,
    id: id.valor,
    anuladoEn: anuladoEn?.toISOString() ?? null,
    impresoEn: impresoEn?.toISOString() ?? null,
    aviso: avisoDeAnulacion(datos.causaDeAnulacion, datos.numero),
    paraAbonoEnCuenta,
    parteDeApertura: null,
    moduloDeOrigen: null,
    ligas: [],
    ...acciones,
  };
}

const cumpleFiltro =
  ({ cuentaBancariaId, estado, desde, hasta }: FiltroDeChequesDeLaEmpresa) =>
  (dto: ChequeListadoDto) =>
    (!cuentaBancariaId || dto.cuentaBancariaId === cuentaBancariaId) &&
    (!estado || dto.estado === estado) &&
    (!desde || dto.fecha >= desde) &&
    (!hasta || dto.fecha <= hasta);

/** La chequera del cheque (serie, cuenta); si no se vinculó ninguna, datos vacíos. */
function datosDeLaChequera(chequeras: ChequerasEnMemoria | undefined, chequeraId: string) {
  return chequeras?.datosDe(chequeraId) ?? { serie: null, cuentaBancariaId: '', cuentaBancariaNombre: '' };
}

/** El movimiento del cheque, si llegó a emitirse. */
async function datosDelMovimiento(
  movimientos: MovimientosEnMemoria | undefined,
  movimientoId: string | null,
): Promise<MovimientoDto | null> {
  if (!movimientoId || !movimientos) return null;
  return movimientos.obtener(movimientoId);
}

/** La causa de la anulación, su aviso fijo y cuándo se imprimió. */
function marcasDeImpresionYAnulacion({ causaDeAnulacion, numero, impresoEn }: PropiedadesDeCheque) {
  return {
    causaDeAnulacion,
    impresoEn: impresoEn?.toISOString() ?? null,
    aviso: avisoDeAnulacion(causaDeAnulacion, numero),
  };
}

/** La fecha del listado: la del movimiento, o si nunca se emitió, la de su anulación. */
function fechaDelListado(movimiento: MovimientoDto | null, anuladoEn: Date | null): string {
  return movimiento ? movimiento.fecha : anuladoEn!.toISOString().slice(0, 10);
}

/** Monto, beneficiario y referencia del cheque; sin movimiento, los tres quedan en `null`. */
function datosDelChequeEmitido(movimiento: MovimientoDto | null) {
  return {
    monto: movimiento?.monto ?? null,
    beneficiario: movimiento?.beneficiario ?? null,
    referencia: movimiento?.referencia ?? null,
  };
}

/**
 * Guarda los cheques en memoria y responde tanto de repositorio como de
 * consultas. Para `siguienteDisponible` y `listarDeLaEmpresa` necesita conocer
 * las chequeras y, para los datos del movimiento, los movimientos: se vincula
 * con `vincularChequeras`/`vincularMovimientos` después de crear las tres.
 */
export class ChequesEnMemoria implements RepositorioCheques, ConsultasCheques {
  readonly registros = new Map<string, Cheque>();
  private chequeras?: ChequerasEnMemoria;
  private movimientos?: MovimientosEnMemoria;

  vincularChequeras(chequeras: ChequerasEnMemoria): void {
    this.chequeras = chequeras;
  }

  vincularMovimientos(movimientos: MovimientosEnMemoria): void {
    this.movimientos = movimientos;
  }

  /** Qué se puede hacer con el cheque, como lo calcularía la consulta real. */
  private accionesDe(cheque: Cheque): AccionesDeCheque {
    const { estado, movimientoId } = cheque.instantanea();
    const hechos = movimientoId && this.movimientos ? this.movimientos.hechosDe(movimientoId) : null;
    return accionesDeCheque(estado, hechos, cheque.estaImpreso);
  }

  private abonoDe(cheque: Cheque): boolean {
    const { movimientoId } = cheque.instantanea();
    return movimientoId && this.movimientos ? this.movimientos.paraAbonoEnCuentaDe(movimientoId) : false;
  }

  async buscar(id: ChequeId): Promise<Cheque | null> {
    const guardado = this.registros.get(id.valor);
    return guardado ? copia(guardado) : null;
  }

  async agregarVarios(varios: Cheque[]): Promise<void> {
    for (const cheque of varios) this.registros.set(cheque.id.valor, copia(cheque));
  }

  async guardar(cheque: Cheque): Promise<void> {
    this.registros.set(cheque.id.valor, copia(cheque));
  }

  async listarDeLaChequera(chequeraId: string, estado?: 'disponible' | 'emitido' | 'anulado'): Promise<ChequeDto[]> {
    return [...this.registros.values()]
      .filter((c) => c.instantanea().chequeraId === chequeraId)
      .filter((c) => !estado || c.instantanea().estado === estado)
      .map((c) => aDto(c, this.accionesDe(c), this.abonoDe(c)))
      .sort((a, b) => a.numero - b.numero);
  }

  async siguienteDeLaChequera(chequeraId: string): Promise<ChequeDto | null> {
    return (await this.listarDeLaChequera(chequeraId, 'disponible'))[0] ?? null;
  }

  async obtener(chequeId: string): Promise<ChequeDto> {
    const cheque = this.registros.get(chequeId);
    if (!cheque) throw new RecursoNoEncontrado('El cheque');
    return aDto(cheque, this.accionesDe(cheque), this.abonoDe(cheque));
  }

  /** Los cheques emitidos y anulados, opcionalmente filtrados; los disponibles no se incluyen. */
  async listarDeLaEmpresa(filtro: FiltroDeChequesDeLaEmpresa): Promise<ChequeListadoDto[]> {
    const emitidosOAnulados = [...this.registros.values()].filter((c) => !c.estaDisponible);
    const listados = await Promise.all(emitidosOAnulados.map((c) => this.aListado(c)));
    return listados.filter(cumpleFiltro(filtro)).sort((a, b) => b.fecha.localeCompare(a.fecha));
  }

  /** Junta el cheque con su chequera (serie, cuenta) y su movimiento, si llegó a emitirse. */
  private async aListado(cheque: Cheque): Promise<ChequeListadoDto> {
    const propiedades = cheque.instantanea();
    const { id, chequeraId, numero, estado, movimientoId, anuladoEn } = propiedades;
    const { serie, cuentaBancariaId, cuentaBancariaNombre } = datosDeLaChequera(this.chequeras, chequeraId);
    const movimiento = await datosDelMovimiento(this.movimientos, movimientoId);
    return {
      id: id.valor,
      chequeraId,
      numero,
      serie,
      cuentaBancariaId,
      cuentaBancariaNombre,
      estado: estado as ChequeListadoDto['estado'],
      noNegociable: propiedades.noNegociable,
      paraAbonoEnCuenta: movimiento?.paraAbonoEnCuenta ?? false,
      fecha: fechaDelListado(movimiento, anuladoEn),
      ...datosDelChequeEmitido(movimiento),
      anuladoEn: anuladoEn?.toISOString() ?? null,
      motivoDeAnulacion: propiedades.motivoDeAnulacion,
      ...marcasDeImpresionYAnulacion(propiedades),
      ...SIN_APERTURA_NI_ORIGEN,
      ...this.accionesDe(cheque),
    };
  }

  async siguienteDisponible(cuentaBancariaId: string): Promise<ChequeDto | null> {
    const activas = this.chequeras?.activasDeLaCuenta(cuentaBancariaId) ?? [];
    const candidatos = [...this.registros.values()]
      .filter((c) => c.estaDisponible)
      .map((cheque) => ({ cheque, chequera: activas.find((a) => a.chequeraId === cheque.instantanea().chequeraId) }))
      .filter((c): c is { cheque: Cheque; chequera: { chequeraId: string; serie: string | null } } => !!c.chequera)
      .sort(
        (a, b) =>
          (a.chequera.serie ?? '').localeCompare(b.chequera.serie ?? '') ||
          a.cheque.instantanea().numero - b.cheque.instantanea().numero,
      );
    const elegido = candidatos[0]?.cheque;
    return elegido ? aDto(elegido, this.accionesDe(elegido), this.abonoDe(elegido)) : null;
  }
}

/** El máximo de cheques por chequera fijo para la prueba. */
export class LimiteDeChequeraFijo implements LimiteDeChequera {
  constructor(private readonly maximo: number) {}

  async maximoDeCheques(): Promise<number> {
    return this.maximo;
  }
}

/** Los módulos activos que se le digan (P3, CCL-B1). */
export class ModulosDeOrigenFijos implements ModulosDeOrigen {
  constructor(private readonly modulos: readonly string[]) {}

  async estaActivo(_operador: Operador, modulo: string): Promise<boolean> {
    return this.modulos.includes(modulo);
  }

  async activos(_operador: Operador): Promise<ReadonlySet<string>> {
    return new Set(this.modulos);
  }
}

/** Un Cuentas por pagar que está activo o no, según se le diga (P3). */
export class CuentasPorPagarFijo extends ModulosDeOrigenFijos {
  constructor(activo: boolean) {
    super(activo ? ['cuentas-por-pagar'] : []);
  }
}
