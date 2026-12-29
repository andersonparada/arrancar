import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { DibujoDto, DibujoResumenDto } from '../aplicacion/dto/dibujo.dto.js';
import type { RepositorioDibujos } from '../aplicacion/puertos/dibujos.js';
import type { Dibujo, DibujoId } from '../dominio/dibujo/dibujo.js';

const aDto = (dibujo: Dibujo): DibujoDto => {
  const { id, empresaId, geometriaDelPlano, ...datos } = dibujo.instantanea();
  return { ...datos, id: id.valor, avisos: [] };
};

const aResumen = (dibujo: Dibujo): DibujoResumenDto => {
  const { id, empresaId, geometria, esquinas, ...datos } = dibujo.instantanea();
  return { ...datos, id: id.valor, avisos: [] };
};

export class DibujosEnMemoria implements RepositorioDibujos {
  readonly registros = new Map<string, Dibujo>();

  async buscarBloqueando(id: DibujoId): Promise<Dibujo | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async buscarPorClave(clave: string): Promise<Dibujo | null> {
    return this.todos().find((dibujo) => dibujo.instantanea().claveDeIdempotencia === clave) ?? null;
  }

  async agregar(dibujo: Dibujo): Promise<void> {
    this.registros.set(dibujo.id.valor, dibujo);
  }

  async guardar(dibujo: Dibujo): Promise<void> {
    this.registros.set(dibujo.id.valor, dibujo);
  }

  async quitarDelPlano(): Promise<void> {}

  async delPlano(): Promise<[]> {
    return [];
  }

  async listar(parcelaId: string): Promise<DibujoResumenDto[]> {
    return this.de(parcelaId).map(aResumen);
  }

  async contar(parcelaId: string): Promise<number> {
    return this.de(parcelaId).length;
  }

  async hayEnElPlano(parcelaId: string): Promise<boolean> {
    return this.de(parcelaId).some((dibujo) => dibujo.instantanea().enElPlano);
  }

  async obtener(dibujoId: string): Promise<DibujoDto> {
    const dibujo = this.registros.get(dibujoId);
    if (!dibujo) throw new RecursoNoEncontrado('El dibujo');
    return aDto(dibujo);
  }

  async eliminarDe(parcelaId: string): Promise<DibujoDto[]> {
    const quitados = this.de(parcelaId).map(aDto);
    quitados.forEach(({ id }) => this.registros.delete(id));
    return quitados;
  }

  private de(parcelaId: string): Dibujo[] {
    return this.todos().filter((dibujo) => dibujo.instantanea().parcelaId === parcelaId);
  }

  private todos(): Dibujo[] {
    return [...this.registros.values()];
  }
}
