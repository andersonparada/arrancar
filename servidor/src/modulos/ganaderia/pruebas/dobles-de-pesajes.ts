import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { FiltroDePesajes, PesajeDeLoteDto, PesajeDto } from '../aplicacion/dto/pesaje.dto.js';
import type { ConsultasPesajes, ConsultasPesajesDeLote } from '../aplicacion/puertos/consultas-pesajes.js';
import type {
  PesajeGuardado,
  RepositorioPesajes,
  RepositorioPesajesDeLote,
} from '../aplicacion/puertos/repositorio-pesajes.js';
import { pesoPromedio } from '../dominio/ganancia-diaria.js';
import type { Pesaje, PesajeId } from '../dominio/pesaje.js';
import type { PesajeDeLote, PesajeDeLoteId } from '../dominio/pesaje-de-lote.js';

/**
 * Los pesajes de la prueba, en un mapa. `registradoPor` hace de usuario de la transacción: la base lo toma de
 * `app.usuario_id`. Chocan igual que en la base: por clave de captura o por animal y día.
 */
export class PesajesEnMemoria implements RepositorioPesajes, ConsultasPesajes {
  private readonly registros = new Map<string, PesajeGuardado>();

  constructor(public registradoPor: string | null = null) {}

  get cantidad(): number {
    return this.registros.size;
  }

  async buscar(id: PesajeId): Promise<Pesaje | null> {
    return this.registros.get(id.valor)?.pesaje ?? null;
  }

  async buscarPorClave(claveDeCaptura: string): Promise<PesajeGuardado | null> {
    return [...this.registros.values()].find((g) => g.pesaje.instantanea().claveDeCaptura === claveDeCaptura) ?? null;
  }

  async agregar(pesaje: Pesaje): Promise<boolean> {
    const { id, animalId, fecha, claveDeCaptura } = pesaje.instantanea();
    const choca = [...this.registros.values()].some((g) => {
      const otro = g.pesaje.instantanea();
      return (
        (otro.animalId === animalId && otro.fecha === fecha) ||
        (claveDeCaptura && otro.claveDeCaptura === claveDeCaptura)
      );
    });
    if (choca) return false;
    this.registros.set(id.valor, { pesaje, registradoPor: this.registradoPor });
    return true;
  }

  async guardar(pesaje: Pesaje): Promise<void> {
    this.registros.set(pesaje.id.valor, { pesaje, registradoPor: this.registradoPor });
  }

  async eliminar(pesaje: Pesaje): Promise<void> {
    this.registros.delete(pesaje.id.valor);
  }

  async contarDelAnimal(animalId: string, fechaDeAlta: string): Promise<{ total: number; fueraDelAlta: number }> {
    const suyos = [...this.registros.values()]
      .map((g) => g.pesaje.instantanea())
      .filter((p) => p.animalId === animalId);
    return { total: suyos.length, fueraDelAlta: suyos.filter((p) => p.fecha !== fechaDeAlta).length };
  }

  async moverPesoDelAlta(animalId: string, { desde, hasta }: { desde: string; hasta: string }): Promise<string | null> {
    const guardado = [...this.registros.values()].find(
      ({ pesaje }) => pesaje.instantanea().animalId === animalId && pesaje.instantanea().fecha === desde,
    );
    if (!guardado) return null;
    const {
      fecha: _fecha,
      id: _id,
      empresaId: _e,
      animalId: _a,
      jornadaId: _j,
      claveDeCaptura: _c,
      esAlDestete: _d,
      ...datos
    } = guardado.pesaje.instantanea();
    guardado.pesaje.corregir({ ...datos, fecha: hasta });
    return datos.pesoKg;
  }

  async obtener(pesajeId: string): Promise<PesajeDto> {
    const guardado = this.registros.get(pesajeId);
    if (!guardado) throw new RecursoNoEncontrado('El pesaje');
    return this.dto(guardado.pesaje);
  }

  async listar({ animalId, jornadaId }: FiltroDePesajes): Promise<PesajeDto[]> {
    return this.todos()
      .filter((p) => (!animalId || p.animalId === animalId) && (!jornadaId || p.jornadaId === jornadaId))
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
  }

  async deLaJornada(jornadaId: string): Promise<PesajeDto[]> {
    return this.todos().filter((p) => p.jornadaId === jornadaId);
  }

  async delAnimal(animalId: string): Promise<PesajeDto[]> {
    return this.todos()
      .filter((p) => p.animalId === animalId)
      .sort((a, b) => a.fecha.localeCompare(b.fecha));
  }

  private todos(): PesajeDto[] {
    return [...this.registros.values()].map((g) => this.dto(g.pesaje));
  }

  private dto(pesaje: Pesaje): PesajeDto {
    const { id, empresaId, claveDeCaptura, ...datos } = pesaje.instantanea();
    return { ...datos, id: id.valor, arete: null };
  }
}

/** Los pesajes de lote de la prueba. Chocan por lote y día. */
export class PesajesDeLoteEnMemoria implements RepositorioPesajesDeLote, ConsultasPesajesDeLote {
  private readonly registros = new Map<string, PesajeDeLote>();

  async buscar(id: PesajeDeLoteId): Promise<PesajeDeLote | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(pesaje: PesajeDeLote): Promise<boolean> {
    const { id, loteId, fecha } = pesaje.instantanea();
    const choca = [...this.registros.values()].some((otro) => {
      const datos = otro.instantanea();
      return datos.loteId === loteId && datos.fecha === fecha;
    });
    if (choca) return false;
    this.registros.set(id.valor, pesaje);
    return true;
  }

  async guardar(pesaje: PesajeDeLote): Promise<void> {
    this.registros.set(pesaje.id.valor, pesaje);
  }

  async eliminar(pesaje: PesajeDeLote): Promise<void> {
    this.registros.delete(pesaje.id.valor);
  }

  async obtener(pesajeId: string): Promise<PesajeDeLoteDto> {
    const pesaje = this.registros.get(pesajeId);
    if (!pesaje) throw new RecursoNoEncontrado('El pesaje del lote');
    return this.dto(pesaje);
  }

  async delLote(loteId: string): Promise<PesajeDeLoteDto[]> {
    return [...this.registros.values()]
      .filter((p) => p.instantanea().loteId === loteId)
      .map((p) => this.dto(p))
      .sort((a, b) => a.fecha.localeCompare(b.fecha));
  }

  private dto(pesaje: PesajeDeLote): PesajeDeLoteDto {
    const { id, empresaId, ...datos } = pesaje.instantanea();
    return { ...datos, id: id.valor, pesoPromedioKg: pesoPromedio(Number(datos.pesoTotalKg), datos.cabezasPesadas) };
  }
}
