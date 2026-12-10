import type {
  CierreDeLactancia,
  NuevaLactancia,
  RepositorioLactancias,
} from '../aplicacion/puertos/repositorio-de-reproduccion.js';
import type { RepositorioJornadas } from '../aplicacion/puertos/repositorio-jornadas.js';
import type { Jornada, JornadaId } from '../dominio/jornada.js';
import type { Lactancia, MotivoDeCierreDeLactancia } from '../dominio/lactancia.js';

/** Las lactancias de la prueba: comparten la lista con `PartosEnMemoria` para que la ficha las vea. */
export class LactanciasEnMemoria implements RepositorioLactancias {
  private contador = 0;

  constructor(private readonly guardadas: Lactancia[] = []) {}

  async vigenteDe(hembraId: string): Promise<Lactancia | null> {
    return this.guardadas.find((l) => l.hembraId === hembraId && l.hasta === null) ?? null;
  }

  async ultimaDe(hembraId: string): Promise<Lactancia | null> {
    const suyas = this.guardadas.filter((l) => l.hembraId === hembraId).sort((a, b) => a.desde.localeCompare(b.desde));
    return suyas.at(-1) ?? null;
  }

  async abrir({ hembraId, partoId, desde }: NuevaLactancia): Promise<void> {
    this.guardadas.push({
      id: `lactancia-${++this.contador}`,
      hembraId,
      partoId,
      desde,
      hasta: null,
      motivoDeCierre: null,
    });
  }

  async cerrar(lactanciaId: string, cierre: { hasta: string; motivo: MotivoDeCierreDeLactancia }): Promise<void> {
    const lactancia = this.guardadas.find((l) => l.id === lactanciaId);
    if (lactancia) Object.assign(lactancia, { hasta: cierre.hasta, motivoDeCierre: cierre.motivo });
  }

  async reabrirLaCerradaEl(hembraId: string, hasta: string, herencia: CierreDeLactancia): Promise<Lactancia | null> {
    const cerrada = this.guardadas.find(
      (l) => l.hembraId === hembraId && l.hasta === hasta && l.motivoDeCierre === 'otro',
    );
    if (!cerrada) return null;
    Object.assign(cerrada, { hasta: herencia.hasta, motivoDeCierre: herencia.motivoDeCierre });
    return cerrada;
  }

  async eliminarDelParto(partoId: string): Promise<Lactancia | null> {
    const indice = this.guardadas.findIndex((l) => l.partoId === partoId);
    return indice < 0 ? null : (this.guardadas.splice(indice, 1)[0] ?? null);
  }
}

/** Las jornadas de la prueba, en un mapa: la prueba las `pone` ya armadas. */
export class JornadasEnMemoria implements RepositorioJornadas {
  private readonly registros = new Map<string, Jornada>();

  poner(jornada: Jornada): void {
    this.registros.set(jornada.id.valor, jornada);
  }

  async buscar(id: JornadaId): Promise<Jornada | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(jornada: Jornada): Promise<void> {
    this.poner(jornada);
  }

  async guardar(jornada: Jornada): Promise<void> {
    this.poner(jornada);
  }

  async eliminar(jornada: Jornada): Promise<void> {
    this.registros.delete(jornada.id.valor);
  }
}
