import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { ConteoDto, FiltrosDeConteos, LineaDeConteoDto, ResumenDeConteo } from '../aplicacion/dto/conteo.dto.js';
import type { ConsultasDeConteos, LectorDePoliticaDeConteos } from '../aplicacion/puertos/entorno-de-conteos.js';
import type {
  AnulacionDeConteo,
  CierreDeConteo,
  ConteoDeLinea,
  ConteoGuardado,
  ExistenciaDeLaBodega,
  LineaDeConteoGuardada,
  RepositorioDeConteos,
} from '../aplicacion/puertos/repositorio-de-conteos.js';
import { deDiezmilesimas } from '../dominio/decimales.js';
import type { AjustesEnMemoria } from './dobles-de-ajustes.js';
import type { KardexEnMemoria } from './dobles-del-kardex.js';

interface ConteoEnMemoria {
  conteo: ConteoGuardado;
  lineas: Map<string, LineaDeConteoGuardada>;
  /** Cuántos movimientos tenía el kardex al abrir, y cuántos al contar cada línea (hace de `creado_en`). */
  movimientosAlAbrir: number;
  movimientosAlContar: Map<string, number>;
  motivoDeAnulacion: string | null;
}

const claveDe = (articuloId: string, loteId: string | null): string => `${articuloId}|${loteId ?? ''}`;

export class PoliticaDeConteosFija implements LectorDePoliticaDeConteos {
  constructor(public bloquea = true) {}

  async bloquearLaBodega(): Promise<boolean> {
    return this.bloquea;
  }
}

/** Los conteos en memoria: guardan y cambian de estado igual que la base, y arman su DTO con el kardex en memoria. */
export class ConteosEnMemoria implements RepositorioDeConteos, ConsultasDeConteos {
  readonly guardados = new Map<string, ConteoEnMemoria>();
  readonly bloqueos: Array<{ id: string; tipo: 'compartido' | 'exclusivo' }> = [];
  readonly bodegasBloqueadas: string[] = [];
  /** Los artículos y su categoría; los que no estén aquí no existen. */
  readonly categoriasDeArticulos = new Map<string, string | null>();
  readonly codigos = new Map<string, string>();
  readonly categorias = new Set<string>();

  constructor(
    private readonly kardex: KardexEnMemoria,
    private readonly ajustes: AjustesEnMemoria,
  ) {}

  async bloquearLaBodega(bodegaId: string): Promise<void> {
    this.bodegasBloqueadas.push(bodegaId);
  }

  /** Las bodegas con pérdidas de producción por aprobar. */
  bodegasConPerdidas = new Set<string>();

  async hayPerdidasPorAprobar(bodegaId: string): Promise<boolean> {
    return this.bodegasConPerdidas.has(bodegaId);
  }

  async hayConteoEnCurso(bodegaId: string): Promise<boolean> {
    return [...this.guardados.values()].some((c) => c.conteo.bodegaId === bodegaId && c.conteo.estado === 'en_curso');
  }

  async existenciasDeLaBodega(bodegaId: string, categoriaId: string | null): Promise<ExistenciaDeLaBodega[]> {
    return [...this.kardex.existenciasPorClave]
      .map(([clave, cantidad]) => ({ partes: clave.split('|') as [string, string, string], cantidad }))
      .filter(({ partes, cantidad }) => partes[0] === bodegaId && cantidad > 0n)
      .filter(({ partes }) => !categoriaId || this.categoriasDeArticulos.get(partes[1]) === categoriaId)
      .map(({ partes, cantidad }) => ({ articuloId: partes[1], loteId: partes[2] || null, cantidad }));
  }

  async hayMovimientosDespuesDe(bodegaId: string, fecha: string): Promise<boolean> {
    return this.kardex.movimientos.some((m) => m.vigente && m.bodegaId === bodegaId && m.fecha > fecha);
  }

  async existenciaDeLasLineas(conteoId: string): Promise<ExistenciaDeLaBodega[]> {
    const { conteo, lineas, movimientosAlAbrir, movimientosAlContar } = this.guardados.get(conteoId)!;
    return [...lineas].map(([clave, linea]) => {
      const hasta = movimientosAlContar.get(clave) ?? this.kardex.movimientos.length;
      const propios = (m: { vigente: boolean; bodegaId: string | null; articuloId: string; loteId: string | null }) =>
        m.vigente && m.bodegaId === conteo.bodegaId && claveDe(m.articuloId, m.loteId) === clave;
      const movidos = this.kardex.movimientos
        .slice(movimientosAlAbrir, hasta)
        .filter(propios)
        .reduce((suma, m) => suma + m.cantidad, 0n);
      return { articuloId: linea.articuloId, loteId: linea.loteId, cantidad: linea.existenciaTeorica + movidos };
    });
  }

  async agregar(conteo: ConteoGuardado, lineas: readonly LineaDeConteoGuardada[]): Promise<void> {
    const mapa = new Map(lineas.map((l) => [claveDe(l.articuloId, l.loteId), { ...l }]));
    this.guardados.set(conteo.id, {
      conteo: { ...conteo },
      lineas: mapa,
      movimientosAlAbrir: this.kardex.movimientos.length,
      movimientosAlContar: new Map(),
      motivoDeAnulacion: null,
    });
  }

  async buscar(id: string, bloqueo?: 'compartido' | 'exclusivo'): Promise<ConteoGuardado | null> {
    if (bloqueo) this.bloqueos.push({ id, tipo: bloqueo });
    const guardado = this.guardados.get(id);
    return guardado ? { ...guardado.conteo } : null;
  }

  async lineas(conteoId: string): Promise<LineaDeConteoGuardada[]> {
    return [...this.guardados.get(conteoId)!.lineas.values()].map((l) => ({ ...l }));
  }

  async existeLaCategoria(categoriaId: string): Promise<boolean> {
    return this.categorias.has(categoriaId);
  }

  async categoriaDelArticulo(articuloId: string): Promise<{ categoriaId: string | null } | null> {
    return this.categoriasDeArticulos.has(articuloId)
      ? { categoriaId: this.categoriasDeArticulos.get(articuloId) ?? null }
      : null;
  }

  async articuloPorCodigo(codigo: string): Promise<string | null> {
    return this.codigos.get(codigo.toUpperCase()) ?? null;
  }

  async contar(conteoId: string, conteo: ConteoDeLinea): Promise<void> {
    const { lineas, movimientosAlContar } = this.guardados.get(conteoId)!;
    const clave = claveDe(conteo.articuloId, conteo.loteId);
    movimientosAlContar.set(clave, this.kardex.movimientos.length);
    const anterior = lineas.get(clave);
    lineas.set(clave, {
      articuloId: conteo.articuloId,
      loteId: conteo.loteId,
      existenciaTeorica: anterior?.existenciaTeorica ?? 0n,
      existenciaAlCerrar: null,
      contado: conteo.contado,
      leidoPorCodigo: conteo.leidoPorCodigo,
      observacion: conteo.observacion,
    });
  }

  async cerrar(conteoId: string, cierre: CierreDeConteo): Promise<void> {
    const guardado = this.guardados.get(conteoId)!;
    guardado.conteo.estado = 'cerrado';
    guardado.conteo.participantes = cierre.participantes;
    for (const linea of cierre.lineas) {
      const propia = guardado.lineas.get(claveDe(linea.articuloId, linea.loteId))!;
      propia.existenciaAlCerrar = linea.existenciaAlCerrar;
      propia.contado ??= 0n;
    }
  }

  async anular(conteoId: string, anulacion: AnulacionDeConteo): Promise<void> {
    const guardado = this.guardados.get(conteoId)!;
    guardado.conteo.estado = 'anulado';
    guardado.motivoDeAnulacion = anulacion.motivo;
  }

  // ConsultasDeConteos
  async listar(filtros: FiltrosDeConteos): Promise<ConteoDto[]> {
    const todos = await Promise.all([...this.guardados.keys()].map((id) => this.obtener(id)));
    return todos
      .filter(
        (c) =>
          (!filtros.estado || c.estado === filtros.estado) && (!filtros.bodegaId || c.bodegaId === filtros.bodegaId),
      )
      .map((c) => ({ ...c, lineas: [] }));
  }

  async obtener(id: string): Promise<ConteoDto> {
    const guardado = this.guardados.get(id);
    if (!guardado) throw new RecursoNoEncontrado('El conteo');
    const { conteo } = guardado;
    const ajuste = [...this.ajustes.guardados.values()].find((a) => a.conteoId === id);
    return {
      ...conteo,
      bodegaNombre: this.kardex.bodegasDelCatalogo.get(conteo.bodegaId)?.nombre ?? '',
      categoriaNombre: null,
      congeladoEn: conteo.congeladoEn.toISOString(),
      cerradoEn: null,
      motivoDeAnulacion: guardado.motivoDeAnulacion,
      ajusteId: ajuste?.id ?? null,
      ajusteNumero: ajuste?.numero ?? null,
      resumen: await this.resumen(id),
      lineas: [...guardado.lineas.values()].map((l) => this.lineaDto(l)),
    };
  }

  async linea(conteoId: string, referencia: { articuloId: string; loteId: string | null }): Promise<LineaDeConteoDto> {
    const linea = this.guardados.get(conteoId)?.lineas.get(claveDe(referencia.articuloId, referencia.loteId));
    if (!linea) throw new RecursoNoEncontrado('La línea del conteo');
    return this.lineaDto(linea);
  }

  async resumen(conteoId: string): Promise<ResumenDeConteo> {
    const lineas = [...this.guardados.get(conteoId)!.lineas.values()];
    const contadas = lineas.filter((l) => l.contado !== null);
    const conDiferencia = contadas.filter((l) => l.contado !== (l.existenciaAlCerrar ?? l.existenciaTeorica));
    return {
      esperados: lineas.length,
      contados: contadas.length,
      pendientes: lineas.length - contadas.length,
      conDiferencia: conDiferencia.length,
    };
  }

  private lineaDto(l: LineaDeConteoGuardada): LineaDeConteoDto {
    const articulo = this.kardex.articulosDelCatalogo.get(l.articuloId);
    const texto = (valor: bigint | null) => (valor === null ? null : deDiezmilesimas(valor));
    const esperado = l.existenciaAlCerrar ?? l.existenciaTeorica;
    return {
      articuloId: l.articuloId,
      articuloCodigo: articulo?.codigo ?? '',
      articuloCodigoDeBarras: null,
      articuloNombre: articulo?.nombre ?? '',
      loteId: l.loteId,
      loteCodigo: null,
      unidadBaseNombre: 'Libra',
      existenciaTeorica: deDiezmilesimas(l.existenciaTeorica),
      existenciaAlCerrar: texto(l.existenciaAlCerrar),
      contado: texto(l.contado),
      diferencia: texto(l.contado === null ? null : l.contado - esperado),
      leidoPorCodigo: l.leidoPorCodigo,
      observacion: l.observacion,
    };
  }
}
