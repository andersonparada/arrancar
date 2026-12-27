import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type {
  AnimalEnRetiroDto,
  AplicacionDto,
  FiltroDeAplicaciones,
  RetiroDeCarneVigenteDto,
  RetiroDeLecheVigenteDto,
} from '../aplicacion/dto/aplicacion-sanitaria.dto.js';
import type { ConsultasAplicaciones } from '../aplicacion/puertos/consultas-aplicaciones.js';
import type { AplicacionGuardada, RepositorioAplicaciones } from '../aplicacion/puertos/repositorio-aplicaciones.js';
import type { AplicacionSanitaria, AplicacionSanitariaId } from '../dominio/aplicacion-sanitaria.js';
import { retiroMasLargo } from '../dominio/retiro.js';

/**
 * Las aplicaciones de la prueba, en un mapa. `registradaPor` hace de usuario de la transacción: la base lo toma de
 * `app.usuario_id`. Chocan igual que en la base: por clave de captura.
 */
export class AplicacionesEnMemoria implements RepositorioAplicaciones, ConsultasAplicaciones {
  private readonly registros = new Map<string, AplicacionGuardada>();

  constructor(public registradaPor: string | null = null) {}

  get cantidad(): number {
    return this.registros.size;
  }

  async buscar(id: AplicacionSanitariaId): Promise<AplicacionSanitaria | null> {
    return this.registros.get(id.valor)?.aplicacion ?? null;
  }

  async buscarPorClave(claveDeCaptura: string): Promise<AplicacionGuardada | null> {
    const todas = [...this.registros.values()];
    return todas.find((g) => g.aplicacion.instantanea().claveDeCaptura === claveDeCaptura) ?? null;
  }

  async agregar(aplicacion: AplicacionSanitaria): Promise<boolean> {
    const { id, claveDeCaptura } = aplicacion.instantanea();
    const choca = [...this.registros.values()].some(
      (g) => claveDeCaptura && g.aplicacion.instantanea().claveDeCaptura === claveDeCaptura,
    );
    if (choca) return false;
    this.registros.set(id.valor, { aplicacion, registradaPor: this.registradaPor });
    return true;
  }

  async guardarDescarga(aplicacion: AplicacionSanitaria): Promise<void> {
    this.registros.set(aplicacion.id.valor, { aplicacion, registradaPor: this.registradaPor });
  }

  async guardarAnulacion(aplicacion: AplicacionSanitaria): Promise<void> {
    this.registros.set(aplicacion.id.valor, { aplicacion, registradaPor: this.registradaPor });
  }

  async eliminar(aplicacion: AplicacionSanitaria): Promise<void> {
    this.registros.delete(aplicacion.id.valor);
  }

  async obtener(aplicacionId: string): Promise<AplicacionDto> {
    const guardada = this.registros.get(aplicacionId);
    if (!guardada) throw new RecursoNoEncontrado('La aplicación');
    return this.dto(guardada.aplicacion);
  }

  async listar({ animalId, productoId, jornadaId }: FiltroDeAplicaciones): Promise<AplicacionDto[]> {
    return this.todas()
      .filter((a) => (!animalId || a.animalId === animalId) && (!productoId || a.productoId === productoId))
      .filter((a) => !jornadaId || a.jornadaId === jornadaId)
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
  }

  async deLaJornada(jornadaId: string): Promise<AplicacionDto[]> {
    return this.todas().filter((a) => a.jornadaId === jornadaId);
  }

  async delAnimal(animalId: string): Promise<AplicacionDto[]> {
    return this.todas()
      .filter((a) => a.animalId === animalId)
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
  }

  async enRetiro(hoy: string): Promise<AnimalEnRetiroDto[]> {
    const porAnimal = new Map<string, AplicacionDto[]>();
    for (const a of this.todas().filter((x) => x.estado === 'vigente'))
      porAnimal.set(a.animalId!, [...(porAnimal.get(a.animalId!) ?? []), a]);
    const vigente = (fecha: string | null) => (fecha !== null && fecha >= hoy ? fecha : null);
    return [...porAnimal.entries()]
      .map(([animalId, propias]) => ({
        animalId,
        arete: null,
        localidadId: 'finca',
        retiroDeLecheHasta: retiroMasLargo(propias.map((a) => vigente(a.retiroDeLecheHasta))),
        retiroDeCarneHasta: retiroMasLargo(propias.map((a) => vigente(a.retiroDeCarneHasta))),
      }))
      .filter((fila) => fila.retiroDeLecheHasta !== null || fila.retiroDeCarneHasta !== null);
  }

  async retiroDeLeche(animalId: string, fecha: string): Promise<RetiroDeLecheVigenteDto | null> {
    const cubren = this.todas()
      .filter((a) => a.animalId === animalId && a.estado === 'vigente' && a.fecha <= fecha)
      .filter((a) => a.retiroDeLecheHasta !== null && a.retiroDeLecheHasta >= fecha)
      .sort((a, b) => (b.retiroDeLecheHasta ?? '').localeCompare(a.retiroDeLecheHasta ?? ''));
    const mayor = cubren[0];
    if (!mayor || mayor.retiroDeLecheHasta === null) return null;
    const { id: aplicacionId, productoId, productoNombre, fecha: aplicadaEl, retiroDeLecheHasta } = mayor;
    return { aplicacionId, productoId, productoNombre, aplicadaEl, retiroDeLecheHasta };
  }

  async retiroDeCarne(animalId: string, fecha: string): Promise<RetiroDeCarneVigenteDto | null> {
    const cubren = this.todas()
      .filter((a) => a.animalId === animalId && a.estado === 'vigente' && a.fecha <= fecha)
      .filter((a) => a.retiroDeCarneHasta !== null && a.retiroDeCarneHasta >= fecha)
      .sort((a, b) => (b.retiroDeCarneHasta ?? '').localeCompare(a.retiroDeCarneHasta ?? ''));
    const mayor = cubren[0];
    if (!mayor || mayor.retiroDeCarneHasta === null) return null;
    const { id: aplicacionId, productoId, productoNombre, fecha: aplicadaEl, retiroDeCarneHasta } = mayor;
    return { aplicacionId, productoId, productoNombre, aplicadaEl, retiroDeCarneHasta };
  }

  private todas(): AplicacionDto[] {
    return [...this.registros.values()].map((g) => this.dto(g.aplicacion));
  }

  private dto(aplicacion: AplicacionSanitaria): AplicacionDto {
    const { id, empresaId, claveDeCaptura, anuladoPor, anuladoEn, ...datos } = aplicacion.instantanea();
    return {
      ...datos,
      id: id.valor,
      arete: null,
      productoNombre: 'Producto de prueba',
      anuladoEn: anuladoEn?.toISOString() ?? null,
    };
  }
}
