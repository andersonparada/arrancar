import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  PublicadorEventosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import { AnularDeterioro } from '../aplicacion/casos-uso/deterioros/anular-deterioro.js';
import type { DependenciasDeDeterioros } from '../aplicacion/casos-uso/deterioros/dependencias-de-deterioros.js';
import { RegistrarDeterioro } from '../aplicacion/casos-uso/deterioros/registrar-deterioro.js';
import type { VistaDelKardex } from '../aplicacion/dto/documento.dto.js';
import type { DeterioroDto, FiltrosDeDeterioros, SolicitudDeDeterioro } from '../aplicacion/dto/deterioro.dto.js';
import type {
  AnulacionDeDeterioro,
  ConsultasDeDeterioros,
  DeterioroGuardado,
  RepositorioDeDeterioros,
  SaldoDelKardex,
} from '../aplicacion/puertos/repositorio-de-deterioros.js';
import { deCentavosEnteros, deDiezmilesimas, deMillonesimas } from '../dominio/decimales.js';
import { CargaInicialFija, MesesCerradosFijos } from './dobles-del-entorno.js';

export const ARTICULO_EVALUADO = 'articulo-evaluado';
export const VISTA_COMPLETA: VistaDelKardex = { verCostos: true, veTodasLasBodegas: true };

/** Los deterioros en memoria; el valor del kardex lo fija la prueba. */
export class DeteriorosEnMemoria implements RepositorioDeDeterioros, ConsultasDeDeterioros {
  readonly guardados = new Map<string, DeterioroGuardado & { motivoDeAnulacion?: string }>();
  readonly articulos = new Map([
    [ARTICULO_EVALUADO, { id: ARTICULO_EVALUADO, nombre: 'Aceite', activo: true, tipoDeInventario: 'mercaderia' }],
  ]);
  readonly bloqueados: string[] = [];
  valorDelKardex = 100_000n;
  /** En diezmilésimas: 100 unidades. */
  existencia = 1_000_000n;

  async bloquearElArticulo(articuloId: string): Promise<void> {
    this.bloqueados.push(articuloId);
  }

  async articulo(articuloId: string) {
    return this.articulos.get(articuloId) ?? null;
  }

  async saldoDelKardexAl(): Promise<SaldoDelKardex> {
    return { valorCentavos: this.valorDelKardex, cantidad: this.existencia };
  }

  async hayVigentesPosteriores(articuloId: string, fecha: string): Promise<boolean> {
    return [...this.guardados.values()].some(
      (d) => d.articuloId === articuloId && d.estado === 'vigente' && d.fecha > fecha,
    );
  }

  async estimacionVigente(articuloId: string, fecha: string): Promise<bigint> {
    return [...this.guardados.values()]
      .filter((d) => d.articuloId === articuloId && d.estado === 'vigente' && d.fecha <= fecha)
      .reduce((suma, d) => suma + (d.clase === 'deterioro' ? d.montoCentavos : -d.montoCentavos), 0n);
  }

  async agregar(deterioro: DeterioroGuardado): Promise<void> {
    this.guardados.set(deterioro.id, deterioro);
  }

  async buscar(id: string): Promise<DeterioroGuardado | null> {
    return this.guardados.get(id) ?? null;
  }

  async anular(id: string, anulacion: AnulacionDeDeterioro): Promise<void> {
    const deterioro = this.guardados.get(id)!;
    this.guardados.set(id, { ...deterioro, estado: 'anulado', motivoDeAnulacion: anulacion.motivo });
  }

  async listar(filtros: FiltrosDeDeterioros): Promise<DeterioroDto[]> {
    const todos = [...this.guardados.keys()].map((id) => this.dtoDe(id));
    return todos.filter((d) => !filtros.estado || d.estado === filtros.estado);
  }

  async obtener(id: string): Promise<DeterioroDto> {
    if (!this.guardados.has(id)) throw new RecursoNoEncontrado('El deterioro');
    return this.dtoDe(id);
  }

  private dtoDe(id: string): DeterioroDto {
    const d = this.guardados.get(id)!;
    return {
      id: d.id,
      numero: d.numero,
      fecha: d.fecha,
      articuloId: d.articuloId,
      articuloCodigo: 'ART-1',
      articuloNombre: 'Aceite',
      clase: d.clase,
      monto: deCentavosEnteros(d.montoCentavos),
      cantidadEvaluada: deDiezmilesimas(d.cantidadEvaluada),
      valorNetoRealizableUnitario: deMillonesimas(d.vnrUnitario),
      motivo: d.motivo,
      estado: d.estado,
      anuladoEn: null,
      motivoDeAnulacion: d.motivoDeAnulacion ?? null,
    };
  }
}

/** El deterioro completo en memoria: noviembre de 2026 en curso, sin meses cerrados. */
export class EscenarioDeDeterioros {
  readonly operador = operadorDePrueba();
  readonly repositorio = new DeteriorosEnMemoria();
  readonly cierres = new MesesCerradosFijos();
  readonly carga = new CargaInicialFija('2026-01-01');
  readonly auditoria = new AuditoriaEnMemoria();
  readonly publicador = new PublicadorEventosEnMemoria();
  readonly dependencias: DependenciasDeDeterioros = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria: this.auditoria,
    correlativos: new CorrelativosEnMemoria(),
    publicadorEventos: this.publicador,
    reloj: new RelojFijo('2026-11-23'),
    cierres: this.cierres,
    cargaInicial: this.carga,
    deterioros: this.repositorio,
    consultas: this.repositorio,
  };

  registrar(cambios: Partial<SolicitudDeDeterioro> = {}, vista: VistaDelKardex = VISTA_COMPLETA) {
    const solicitud: SolicitudDeDeterioro = {
      articuloId: ARTICULO_EVALUADO,
      fecha: '2026-10-31',
      cantidadEvaluada: '100.0000',
      valorNetoRealizableUnitario: '7.500000',
      monto: null,
      clase: null,
      motivo: 'Producto con baja rotación',
      ...cambios,
    };
    return new RegistrarDeterioro(this.dependencias).ejecutar(this.operador, solicitud, vista);
  }

  anular(deterioroId: string, motivo = 'Se registró por error', vista: VistaDelKardex = VISTA_COMPLETA) {
    return new AnularDeterioro(this.dependencias).ejecutar(this.operador, { deterioroId, motivo }, vista);
  }
}
