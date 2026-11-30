import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type {
  ConteoDeInventarioDto,
  InventarioDto,
  InventarioResumenDto,
  LineaDeInventarioDto,
  SobranteDeInventarioDto,
} from '../aplicacion/dto/inventario.dto.js';
import type {
  ActivoLeido,
  ConsultasInventarios,
  LectorDeActivosDelInventario,
  LineaConEstadoDelInventario,
} from '../aplicacion/puertos/consultas-inventarios.js';
import type { NuevoSobrante, RepositorioInventarios } from '../aplicacion/puertos/repositorio-inventarios.js';
import type { Inventario } from '../dominio/inventario.js';
import type { AutorDelConteo, LineaDeInventario } from '../dominio/linea-de-inventario.js';
import { proponerAcciones, type LineaParaProponer } from '../dominio/propuestas-de-inventario.js';
import type { ActivosEnMemoria } from './dobles-de-activos.js';

/** Los inventarios, sus líneas y sobrantes en memoria; lee los activos del doble de activos. */
export class InventariosEnMemoria
  implements RepositorioInventarios, ConsultasInventarios, LectorDeActivosDelInventario
{
  readonly inventarios = new Map<string, Inventario>();
  readonly lineas = new Map<string, LineaDeInventario>();
  readonly sobrantes = new Map<string, NuevoSobrante & { id: string }>();

  constructor(private readonly activos: ActivosEnMemoria) {}

  private llave = (inventarioId: string, activoId: string) => `${inventarioId}|${activoId}`;

  async agregar(inventario: Inventario, lineas: readonly LineaDeInventario[]): Promise<void> {
    this.inventarios.set(inventario.id.valor, inventario);
    for (const linea of lineas) this.lineas.set(this.llave(linea.inventarioId, linea.activoId), linea);
  }

  async buscarBloqueando(id: string): Promise<Inventario | null> {
    return this.inventarios.get(id) ?? null;
  }

  buscarParaContar = (id: string) => this.buscarBloqueando(id);

  async guardar(inventario: Inventario): Promise<void> {
    this.inventarios.set(inventario.id.valor, inventario);
  }

  async numeroEnCurso(localidadId: string | null): Promise<number | null> {
    const abierto = [...this.inventarios.values()]
      .map((inventario) => inventario.instantanea())
      .find((i) => i.estado === 'en_curso' && i.localidadId === localidadId);
    return abierto?.numero ?? null;
  }

  async linea(inventarioId: string, activoId: string): Promise<LineaDeInventario | null> {
    return this.lineas.get(this.llave(inventarioId, activoId)) ?? null;
  }

  async guardarLinea(linea: LineaDeInventario): Promise<void> {
    this.lineas.set(this.llave(linea.inventarioId, linea.activoId), linea);
  }

  private delInventario(inventarioId: string): LineaDeInventario[] {
    return [...this.lineas.values()].filter((linea) => linea.inventarioId === inventarioId);
  }

  async dejarPendientesComoNoEncontrados(inventarioId: string, autor: AutorDelConteo): Promise<number> {
    const pendientes = this.delInventario(inventarioId).filter((linea) => linea.resultado === 'pendiente');
    for (const linea of pendientes)
      await this.guardarLinea({ ...linea, resultado: 'no_encontrado', contadoEn: autor.ahora });
    return pendientes.length;
  }

  async contarPendientes(inventarioId: string): Promise<number> {
    return this.delInventario(inventarioId).filter((linea) => linea.resultado === 'pendiente').length;
  }

  async agregarSobrantes(sobrantes: readonly NuevoSobrante[]): Promise<string[]> {
    return sobrantes.map((sobrante) => {
      const id = crypto.randomUUID();
      this.sobrantes.set(id, { ...sobrante, id });
      return id;
    });
  }

  async esperados(localidadId: string | null) {
    return [...this.activos.registros.values()]
      .map((activo) => activo.instantanea())
      .filter((a) => a.estado !== 'dado_de_baja' && (localidadId === null || a.localidadId === localidadId))
      .map((a) => ({ activoId: a.id.valor, cantidad: a.cantidad }));
  }

  async buscar({ activoId, codigo }: { activoId?: string; codigo?: string }): Promise<ActivoLeido | null> {
    const encontrado = [...this.activos.registros.values()]
      .map((activo) => activo.instantanea())
      .find((a) => (activoId ? a.id.valor === activoId : a.codigo.toUpperCase() === codigo?.toUpperCase()));
    if (!encontrado) return null;
    const { id, codigo: suyo, descripcion, localidadId, cantidad } = encontrado;
    return { id: id.valor, codigo: suyo, descripcion, localidadId, cantidad };
  }

  async lineasParaProponer(inventarioId: string): Promise<LineaParaProponer[]> {
    return this.delInventario(inventarioId).map((linea) => this.conActivo(linea));
  }

  async lineaParaProponer(inventarioId: string, activoId: string): Promise<LineaConEstadoDelInventario | null> {
    const linea = await this.linea(inventarioId, activoId);
    if (!linea) return null;
    const estadoDelInventario = this.inventarios.get(inventarioId)!.instantanea().estado;
    return { ...this.conActivo(linea), estadoDelInventario };
  }

  private conActivo(linea: LineaDeInventario): LineaParaProponer {
    const activo = this.activos.registros.get(linea.activoId)!.instantanea();
    return {
      ...linea,
      codigo: activo.codigo,
      descripcion: activo.descripcion,
      estadoDelActivo: activo.estado,
      cantidadActual: activo.cantidad,
      localidadActualId: activo.localidadId,
    };
  }

  async conteo(inventarioId: string): Promise<ConteoDeInventarioDto> {
    const lineas = this.delInventario(inventarioId);
    const cuantas = (resultado: string) => lineas.filter((linea) => linea.resultado === resultado).length;
    return {
      esperados: lineas.length,
      pendientes: cuantas('pendiente'),
      encontrados: cuantas('encontrado'),
      noEncontrados: cuantas('no_encontrado'),
      enOtraUbicacion: cuantas('en_otra_ubicacion'),
      sobrantes: [...this.sobrantes.values()].filter((s) => s.inventarioId === inventarioId).length,
    };
  }

  async lineaContada(inventarioId: string, activoId: string): Promise<LineaDeInventarioDto> {
    const linea = await this.linea(inventarioId, activoId);
    if (!linea) throw new RecursoNoEncontrado('El activo del inventario');
    const { codigo, descripcion } = this.conActivo(linea);
    const { contadoEn, ...resto } = linea;
    return {
      ...{ activoId, codigo, descripcion, localidadEncontradaNombre: null },
      ...{ resultado: resto.resultado, localidadEncontradaId: resto.localidadEncontradaId },
      ...{ estadoFisico: resto.estadoFisico, observacion: resto.observacion, leidoPorQr: resto.leidoPorQr },
      ...{ cantidadEsperada: resto.cantidadEsperada, cantidadEncontrada: resto.cantidadEncontrada },
      contadoEn: contadoEn?.toISOString() ?? null,
    };
  }

  async sobrante(id: string): Promise<SobranteDeInventarioDto> {
    const sobrante = this.sobrantes.get(id);
    if (!sobrante) throw new RecursoNoEncontrado('El sobrante');
    return { id, descripcion: sobrante.descripcion, codigoLeido: sobrante.codigoLeido, regularizadoConActivoId: null };
  }

  async listar(): Promise<InventarioResumenDto[]> {
    return Promise.all([...this.inventarios.keys()].map((id) => this.obtener(id)));
  }

  async obtener(id: string): Promise<InventarioDto> {
    const inventario = this.inventarios.get(id);
    if (!inventario) throw new RecursoNoEncontrado('El inventario');
    const { empresaId: _empresaId, id: _id, cerradoPor: _c, anuladoPor: _a, ...datos } = inventario.instantanea();
    const lineas = await Promise.all(this.delInventario(id).map((l) => this.lineaContada(id, l.activoId)));
    return {
      ...datos,
      id,
      localidadNombre: null,
      cerradoEn: datos.cerradoEn?.toISOString() ?? null,
      anuladoEn: datos.anuladoEn?.toISOString() ?? null,
      conteo: await this.conteo(id),
      lineas,
      sobrantes: await Promise.all(
        [...this.sobrantes.values()].filter((s) => s.inventarioId === id).map((s) => this.sobrante(s.id)),
      ),
      propuestas: datos.estado === 'cerrado' ? proponerAcciones(await this.lineasParaProponer(id)) : [],
    };
  }
}
