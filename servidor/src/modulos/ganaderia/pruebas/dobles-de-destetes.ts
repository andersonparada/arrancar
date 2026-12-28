import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { DesteteDeCamadaDto } from '../aplicacion/dto/destete-de-camada.dto.js';
import type {
  DesteteGuardado,
  RepositorioDestetesDeCamada,
} from '../aplicacion/puertos/repositorio-de-destetes-de-camada.js';
import type { DesteteDeCamada } from '../dominio/destete-de-camada.js';

/** Los destetes de camada en memoria; `registradoPor` hace de usuario de la transacción. */
export class DestetesEnMemoria implements RepositorioDestetesDeCamada {
  private readonly registros = new Map<string, DesteteDeCamada>();
  registradoPor: string | null = null;

  private todos(): DesteteDeCamada[] {
    return [...this.registros.values()];
  }

  async buscar(id: string): Promise<DesteteDeCamada | null> {
    return this.registros.get(id) ?? null;
  }

  async buscarPorClave(clave: string): Promise<DesteteGuardado | null> {
    const destete = this.todos().find((d) => d.instantanea().claveDeCaptura === clave);
    return destete ? { destete, registradoPor: this.registradoPor } : null;
  }

  async vigenteDelParto(partoId: string): Promise<DesteteDeCamada | null> {
    const vigente = (d: DesteteDeCamada) => d.instantanea().partoId === partoId && d.instantanea().estado === 'vigente';
    return this.todos().find(vigente) ?? null;
  }

  async deLaMadre(madreId: string): Promise<DesteteDeCamadaDto[]> {
    return this.todos()
      .filter((d) => d.instantanea().madreId === madreId)
      .map((d) => this.dto(d));
  }

  async obtener(id: string): Promise<DesteteDeCamadaDto> {
    const destete = this.registros.get(id);
    if (!destete) throw new RecursoNoEncontrado('El destete');
    return this.dto(destete);
  }

  async agregar(destete: DesteteDeCamada): Promise<boolean> {
    if (await this.buscarPorClave(destete.instantanea().claveDeCaptura)) return false;
    this.registros.set(destete.id.valor, destete);
    return true;
  }

  async guardarAnulacion(): Promise<void> {}

  private dto(destete: DesteteDeCamada): DesteteDeCamadaDto {
    const { id, empresaId, claveDeCaptura, parId, anuladoPor, anuladoEn, ...datos } = destete.instantanea();
    return { ...datos, id: id.valor, anuladoEn: anuladoEn?.toISOString() ?? null };
  }
}
