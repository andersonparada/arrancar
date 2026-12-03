import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { FormaDeVentaDto } from '../aplicacion/dto/forma-de-venta.dto.js';
import type {
  ConsultasFormas,
  ReferenciasDeForma,
  RepositorioFormas,
} from '../aplicacion/puertos/puertos-de-formas.js';
import type { FormaDeVenta, FormaDeVentaId } from '../dominio/forma-de-venta.js';
import type { NumeracionesEnMemoria } from './dobles-de-numeraciones.js';

/** Guarda las formas en memoria y responde tanto de repositorio como de consultas; las numeraciones las toma de su doble. */
export class FormasEnMemoria implements RepositorioFormas, ConsultasFormas {
  private readonly registros = new Map<string, FormaDeVenta>();

  constructor(private readonly numeraciones: NumeracionesEnMemoria) {}

  async buscar(id: FormaDeVentaId): Promise<FormaDeVenta | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(forma: FormaDeVenta): Promise<void> {
    this.registros.set(forma.id.valor, forma);
  }

  async guardar(forma: FormaDeVenta): Promise<void> {
    this.registros.set(forma.id.valor, forma);
  }

  async eliminar(forma: FormaDeVenta): Promise<void> {
    this.registros.delete(forma.id.valor);
  }

  async listar(): Promise<FormaDeVentaDto[]> {
    return Promise.all([...this.registros.values()].map((forma) => this.aDto(forma)));
  }

  async obtener(formaId: string): Promise<FormaDeVentaDto> {
    const forma = this.registros.get(formaId);
    if (!forma) throw new RecursoNoEncontrado('La forma de venta');
    return this.aDto(forma);
  }

  private async aDto(forma: FormaDeVenta): Promise<FormaDeVentaDto> {
    const { id, empresaId, ...datos } = forma.instantanea();
    const numeraciones = (await this.numeraciones.deLaForma(id.valor)).map((n) => {
      const { nombre, prefijo, cajaId, activa } = n.instantanea();
      return { id: n.id.valor, nombre, prefijo, cajaId, activa };
    });
    const general = numeraciones.find((n) => n.cajaId === null && n.activa);
    return { ...datos, id: id.valor, clase: 'control', prefijo: general?.prefijo ?? null, numeraciones };
  }
}

/** Referencias en memoria: las cajas y usuarios que se den de alta y si la empresa está inscrita. */
export class ReferenciasDeFormaEnMemoria implements ReferenciasDeForma {
  readonly cajas = new Set<string>();
  readonly usuarios = new Set<string>();
  inscrita = false;

  async cajasExisten(ids: readonly string[]): Promise<boolean> {
    return ids.every((id) => this.cajas.has(id));
  }

  async cajasVisibles(ids: readonly string[]): Promise<string[]> {
    return ids.filter((id) => this.cajas.has(id));
  }

  async sonDeLaEmpresa(usuarioIds: readonly string[]): Promise<boolean> {
    return usuarioIds.every((id) => this.usuarios.has(id));
  }

  async estaInscrita(): Promise<boolean> {
    return this.inscrita;
  }
}
