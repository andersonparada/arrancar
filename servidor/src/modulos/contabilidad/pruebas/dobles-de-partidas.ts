import { fechasDeClave } from '../dominio/cierre/calendario-de-cierre.js';
import type { PeriodoListado } from '../aplicacion/puertos/puertos-de-cierre.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type {
  FiltroDePartidas,
  LineaDePartidaDto,
  PaginaDePartidasDto,
  PartidaDto,
} from '../aplicacion/dto/partida.dto.js';
import type {
  AuxiliaresDeLineas,
  ConfiguracionDePartidas,
  ConsultasPartidas,
  CuentasParaPartidas,
  RepositorioPartidas,
  RepositorioPeriodos,
  VerificadorDeAuxiliares,
} from '../aplicacion/puertos/puertos-de-partidas.js';
import type { Cuenta, CuentaId } from '../dominio/cuenta.js';
import type { LineaDePartida } from '../dominio/linea-de-partida.js';
import type { Partida, PartidaId } from '../dominio/partida.js';
import { Periodo, type EstadoDePeriodo, type PropiedadesDePeriodo } from '../dominio/periodo.js';
import type { CuentasEnMemoria } from './dobles-de-cuentas.js';

const aTexto = (fecha: Date | null): string | null => fecha?.toISOString() ?? null;

/** Las partidas de una sola empresa, en memoria; también responde las consultas (sin filtros: no es lo que se prueba). */
export class PartidasEnMemoria implements RepositorioPartidas, ConsultasPartidas {
  private readonly registros = new Map<string, Partida>();

  constructor(private readonly cuentas: CuentasEnMemoria) {}

  async buscar(id: PartidaId): Promise<Partida | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async buscarParaCambiar(id: PartidaId): Promise<Partida | null> {
    return this.buscar(id);
  }

  async agregar(partida: Partida): Promise<void> {
    this.registros.set(partida.id.valor, partida);
  }

  async agregarVarias(partidas: readonly Partida[]): Promise<void> {
    for (const partida of partidas) await this.agregar(partida);
  }

  async guardarContabilizadas(_partidas: readonly Partida[]): Promise<void> {}

  async guardar(_partida: Partida): Promise<void> {}

  async reemplazarLineas(_partida: Partida): Promise<void> {}

  async eliminar(partida: Partida): Promise<void> {
    this.registros.delete(partida.id.valor);
  }

  async tieneReversa(id: PartidaId): Promise<boolean> {
    return this.todas().some((partida) => {
      const { reversaDeId, estado } = partida.instantanea();
      return reversaDeId?.valor === id.valor && estado !== 'anulada';
    });
  }

  todas(): Partida[] {
    return [...this.registros.values()];
  }

  async listar(_filtro: FiltroDePartidas): Promise<PaginaDePartidasDto> {
    const elementos = await Promise.all(this.todas().map((partida) => this.obtener(partida.id.valor)));
    return { elementos, total: elementos.length };
  }

  async obtener(partidaId: string): Promise<PartidaDto> {
    const partida = this.registros.get(partidaId);
    if (!partida) throw new RecursoNoEncontrado('La partida');
    const { lineas, ...resto } = this.sinLineas(partida);
    return { ...resto, lineas: await Promise.all(lineas.map((linea) => this.lineaDto(linea))) };
  }

  private sinLineas(partida: Partida) {
    const { id, empresaId: _empresa, reversaDeId, total, aprobadaEn, anuladaEn, ...datos } = partida.instantanea();
    return {
      ...datos,
      numeroDeDiario: null,
      id: id.valor,
      total: deCentavos(total),
      reversaDeId: reversaDeId?.valor ?? null,
      reversadaPorId: this.reversadaPor(id.valor),
      tieneArchivoDeRespaldo: datos.respaldoArchivoId !== null,
      aprobadaEn: aTexto(aprobadaEn),
      anuladaEn: aTexto(anuladaEn),
    };
  }

  private reversadaPor(id: string): string | null {
    const reversa = this.todas().find((otra) => otra.instantanea().reversaDeId?.valor === id);
    return reversa?.id.valor ?? null;
  }

  private async lineaDto(linea: LineaDePartida): Promise<LineaDePartidaDto> {
    const cuenta = await this.cuentas.obtener(linea.cuentaId);
    return {
      ...linea,
      cuentaCodigo: cuenta.codigo,
      cuentaNombre: cuenta.nombre,
      referenciaReservada: linea.referenciaReservada ?? null,
      terceroNombre: null,
      debe: deCentavos(linea.debe),
      haber: deCentavos(linea.haber),
    };
  }
}

/** Los períodos nacen abiertos; la prueba los cierra con `poner`. */
export class PeriodosEnMemoria implements RepositorioPeriodos {
  private readonly estados = new Map<string, EstadoDePeriodo>();

  poner(ejercicio: number, mes: number, estado: EstadoDePeriodo): void {
    this.estados.set(`${ejercicio}-${mes}`, estado);
  }

  /** El estado del mes; `null` si nunca se puso (el mes aún no existe). */
  estadoDe(ejercicio: number, mes: number): EstadoDePeriodo | null {
    return this.estados.get(`${ejercicio}-${mes}`) ?? null;
  }

  /** Los períodos que no están abiertos, como los ve el calendario: meses `AAAA-MM` y ejercicios con el 13 cerrado. */
  cerrados(): { meses: Set<string>; ejercicios: Set<number> } {
    const meses = new Set<string>();
    const ejercicios = new Set<number>();
    for (const [llave, estado] of this.estados) {
      const [ejercicio, mes] = llave.split('-').map(Number) as [number, number];
      if (estado === 'abierto') continue;
      if (mes === 13) ejercicios.add(ejercicio);
      else meses.add(`${ejercicio}-${String(mes).padStart(2, '0')}`);
    }
    return { meses, ejercicios };
  }

  async listar(): Promise<PeriodoListado[]> {
    return [...this.estados].map(([llave, estado]) => {
      const [ejercicio, mes] = llave.split('-').map(Number) as [number, number];
      const sinCierre = { cerradoEn: null, cerradoPor: null, motivoDeCierre: null };
      const fechas = fechasDeClave({ ejercicio, mes });
      return { ejercicio, mes, ...fechas, estado, vecesReabierto: 0, definitivoPor: null, ...sinCierre };
    });
  }

  async bloquearParaEscribir(periodo: PropiedadesDePeriodo): Promise<Periodo> {
    const estado = this.estados.get(`${periodo.ejercicio}-${periodo.mes}`) ?? 'abierto';
    return Periodo.reconstruir({
      ...periodo,
      estado,
      definitivoPor: estado === 'definitivo' ? 'impresion' : null,
    });
  }
}

/** Las cuentas de las líneas, de las que tiene la memoria de cuentas. */
export class CuentasDeLineasEnMemoria implements CuentasParaPartidas {
  constructor(private readonly cuentas: CuentasEnMemoria) {}

  async buscarVarias(ids: readonly string[]): Promise<Cuenta[]> {
    const encontradas = await Promise.all(ids.map((id) => this.cuentas.buscar(Identificador.desde(id) as CuentaId)));
    return encontradas.filter((cuenta): cuenta is Cuenta => cuenta !== null);
  }
}

/** Los terceros, localidades y departamentos que «existen» en la prueba. */
export class AuxiliaresFijos implements VerificadorDeAuxiliares {
  constructor(public existen: AuxiliaresDeLineas = { terceros: [], localidades: [], departamentos: [] }) {}

  async existentes(ids: AuxiliaresDeLineas): Promise<AuxiliaresDeLineas> {
    const de = (pedidos: string[], hay: string[]) => pedidos.filter((id) => hay.includes(id));
    return {
      terceros: de(ids.terceros, this.existen.terceros),
      localidades: de(ids.localidades, this.existen.localidades),
      departamentos: de(ids.departamentos, this.existen.departamentos),
    };
  }
}

/** La configuración de la empresa en la prueba. */
export class ConfiguracionDePartidasFija implements ConfiguracionDePartidas {
  constructor(public aprobacion = false) {}

  async requiereAprobacion(_operador: Operador): Promise<boolean> {
    return this.aprobacion;
  }
}
