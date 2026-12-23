import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { ArqueoDto, FiltroDeArqueos } from '../aplicacion/dto/arqueo.dto.js';
import type { FiltroDeMovimientos, MovimientoDeCajaDto } from '../aplicacion/dto/movimiento.dto.js';
import type {
  AutorizacionConsumida,
  AutorizacionesDeCaja,
  ConsumoDeAutorizacion,
  NuevaAutorizacionDeCaja,
} from '../aplicacion/puertos/puertos-de-autorizaciones.js';
import type {
  ConsultasDeArqueos,
  ControlesDeCaja,
  OpcionesDeLecturaDeArqueos,
  RepositorioDeArqueos,
} from '../aplicacion/puertos/puertos-de-arqueos.js';
import type {
  CatalogoDeCaja,
  ComprasDeInventarioDesdeCaja,
  ConceptoDeCaja,
  ConsultasDeMovimientos,
  DatosDeCompraSinFactura,
  FuncionesDeEmpresa,
  MedioDeCaja,
  PartidasDelTurno,
  MovimientoPrevio,
  RepositorioDeMovimientos,
} from '../aplicacion/puertos/puertos-de-movimientos.js';
import type { Arqueo } from '../dominio/arqueo.js';
import type { PartidaDelTurno } from '../dominio/esperado-del-turno.js';
import type { MovimientoDeCaja } from '../dominio/movimiento-de-caja.js';

/** Los movimientos en memoria; el usuario que los creó se fija con `creadoPor`. */
export class MovimientosEnMemoria implements RepositorioDeMovimientos, ConsultasDeMovimientos {
  readonly registros: MovimientoDeCaja[] = [];
  readonly anulaciones: { id: string; anuladoPor: string; motivo: string }[] = [];
  creadoPor = 'creador';

  async agregar(movimiento: MovimientoDeCaja): Promise<void> {
    this.registros.push(movimiento);
  }

  async agregarSiLaClaveEsNueva(movimiento: MovimientoDeCaja): Promise<boolean> {
    const clave = movimiento.instantanea().claveDeIdempotencia;
    if (clave && (await this.previoDeLaClave(clave)) !== null) return false;
    this.registros.push(movimiento);
    return true;
  }

  async bloquear(id: string): Promise<MovimientoDeCaja | null> {
    return this.registros.find((movimiento) => movimiento.id.valor === id) ?? null;
  }

  /** Quién registró lo que ya está guardado; nulo no se compara. */
  autor: string | null = null;

  async previoDeLaClave(clave: string): Promise<MovimientoPrevio | null> {
    const repetido = this.registros.find((m) => m.instantanea().claveDeIdempotencia === clave);
    if (!repetido) return null;
    return { id: repetido.id.valor, hashDelContenido: repetido.instantanea().hashDelContenido, creadoPor: this.autor };
  }

  async guardarConfirmacion(): Promise<void> {}

  async guardarAnulacion(
    movimiento: MovimientoDeCaja,
    anulacion: { anuladoPor: string; motivo: string },
  ): Promise<void> {
    this.anulaciones.push({ id: movimiento.id.valor, ...anulacion });
  }

  async listar(_filtro: FiltroDeMovimientos): Promise<MovimientoDeCajaDto[]> {
    return this.registros.map((movimiento) => this.aDto(movimiento));
  }

  async obtener(movimientoId: string): Promise<MovimientoDeCajaDto> {
    const movimiento = this.registros.find((registro) => registro.id.valor === movimientoId);
    if (!movimiento) throw new RecursoNoEncontrado('El movimiento');
    return this.aDto(movimiento);
  }

  private aDto(movimiento: MovimientoDeCaja): MovimientoDeCajaDto {
    const { id, empresaId, montoEnCentavos, ...datos } = movimiento.instantanea();
    return {
      ...datos,
      id: id.valor,
      monto: deCentavos(montoEnCentavos),
      medio: 'Efectivo',
      concepto: null,
      confirmadoEn: null,
      creadoPor: this.creadoPor,
      creadoEn: '2026-11-20T12:00:00.000Z',
    };
  }
}

/** Los arqueos en memoria; las consultas no ocultan nada (eso lo prueba la API contra la base real). */
export class ArqueosEnMemoria implements RepositorioDeArqueos, ConsultasDeArqueos {
  readonly registros: Arqueo[] = [];
  readonly anulaciones: { id: string; motivo: string }[] = [];

  async agregar(arqueo: Arqueo): Promise<void> {
    this.registros.push(arqueo);
  }

  async bloquear(id: string): Promise<Arqueo | null> {
    return this.registros.find((arqueo) => arqueo.id.valor === id) ?? null;
  }

  async deCierreVigente(turnoId: string): Promise<Arqueo | null> {
    const vigente = this.registros.find((a) => {
      const propias = a.instantanea();
      return propias.turnoId === turnoId && propias.clase === 'de_cierre' && propias.estado === 'vigente';
    });
    return vigente ?? null;
  }

  async guardarAnulacion(arqueo: Arqueo, anulacion: { anuladoPor: string; motivo: string }): Promise<void> {
    this.anulaciones.push({ id: arqueo.id.valor, motivo: anulacion.motivo });
  }

  async listar(_filtro: FiltroDeArqueos, _opciones: OpcionesDeLecturaDeArqueos): Promise<ArqueoDto[]> {
    return [];
  }

  async obtener(arqueoId: string, _opciones: OpcionesDeLecturaDeArqueos): Promise<ArqueoDto> {
    const arqueo = this.registros.find((registro) => registro.id.valor === arqueoId);
    if (!arqueo) throw new RecursoNoEncontrado('El arqueo');
    const propias = arqueo.instantanea();
    return { id: propias.id.valor, estado: propias.estado, turnoId: propias.turnoId } as ArqueoDto;
  }
}

/** Medios y conceptos de prueba: lo que se registre con `medios` y `conceptos` existe y está activo. */
export class CatalogoEnMemoria implements CatalogoDeCaja {
  readonly medios = new Map<string, MedioDeCaja>();
  readonly conceptos = new Map<string, ConceptoDeCaja>();

  async medio(id: string): Promise<MedioDeCaja | null> {
    return this.medios.get(id) ?? null;
  }

  async concepto(id: string): Promise<ConceptoDeCaja | null> {
    return this.conceptos.get(id) ?? null;
  }

  async conceptoDeTransito(): Promise<string> {
    return 'concepto-de-transito';
  }
}

export class PartidasEnMemoria implements PartidasDelTurno {
  partidas: PartidaDelTurno[] = [];

  async de(_turnoId: string): Promise<PartidaDelTurno[]> {
    return this.partidas;
  }
}

export class ControlesFijos implements ControlesDeCaja {
  constructor(
    public tolerancia = 0,
    public tope = 0,
    public ciego: 'segun_usuarios' | 'siempre' | 'nunca' = 'nunca',
  ) {}

  async toleranciaEnCentavos(): Promise<number> {
    return this.tolerancia;
  }

  async topeDeGastoEnCentavos(): Promise<number> {
    return this.tope;
  }

  async arqueoCiego() {
    return this.ciego;
  }
}

export class FuncionesFijas implements FuncionesDeEmpresa {
  constructor(
    public controla = true,
    public bancos = false,
    public caja = true,
  ) {}

  async cajaEncendida(): Promise<boolean> {
    return this.caja;
  }

  async controlaExistencias(): Promise<boolean> {
    return this.controla;
  }

  async bancosActivo(): Promise<boolean> {
    return this.bancos;
  }
}

export class ComprasEnMemoria implements ComprasDeInventarioDesdeCaja {
  readonly pedidas: DatosDeCompraSinFactura[] = [];

  async registrar(datos: DatosDeCompraSinFactura): Promise<{ documentoId: string }> {
    this.pedidas.push(datos);
    return { documentoId: crypto.randomUUID() };
  }
}

/** Las autorizaciones vigentes: `conceder` agrega una y `consumir` la gasta si coincide todo. */
export class AutorizacionesDeCajaEnMemoria implements AutorizacionesDeCaja {
  readonly vigentes = new Map<string, ConsumoDeAutorizacion>();

  conceder(autorizacion: ConsumoDeAutorizacion): void {
    this.vigentes.set(autorizacion.autorizacionId, autorizacion);
  }

  async emitir(_nueva: NuevaAutorizacionDeCaja): Promise<{ id: string; expiraEn: Date }> {
    return { id: crypto.randomUUID(), expiraEn: new Date() };
  }

  async consumir(consumo: ConsumoDeAutorizacion): Promise<AutorizacionConsumida | null> {
    const vigente = this.vigentes.get(consumo.autorizacionId);
    if (!vigente || JSON.stringify(vigente) !== JSON.stringify(consumo)) return null;
    this.vigentes.delete(consumo.autorizacionId);
    return { autorizadaPor: 'otra-persona', autoaprobada: false };
  }
}
