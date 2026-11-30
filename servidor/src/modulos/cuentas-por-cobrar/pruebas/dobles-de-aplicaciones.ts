import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { AplicadorDeAbonoRecibido } from '../aplicacion/casos-uso/aplicaciones/aplicar-abono-recibido.js';
import type {
  AplicacionDeAbono,
  LibroDeVentasProcesado,
  NuevaAplicacionDeAbono,
  RepositorioDeAplicaciones,
} from '../aplicacion/puertos/puertos-de-aplicaciones.js';
import type { DocumentoPorCobrar } from '../dominio/documento-por-cobrar.js';

/** Registra a qué abonos se les pidió aplicarse solos y responde los avisos que se le indiquen. */
export class AplicadorEnMemoria implements AplicadorDeAbonoRecibido {
  recibidos: DocumentoPorCobrar[] = [];
  avisos: string[] = [];

  async ejecutar(_operador: Operador, abono: DocumentoPorCobrar): Promise<string[]> {
    this.recibidos.push(abono);
    return this.avisos;
  }
}

export class AplicacionesEnMemoria implements RepositorioDeAplicaciones {
  lista: AplicacionDeAbono[] = [];

  async agregar(nuevas: readonly NuevaAplicacionDeAbono[]): Promise<void> {
    for (const nueva of nuevas) this.lista.push({ ...nueva, id: crypto.randomUUID(), vigente: true });
  }

  async cargosConAplicacionVigente(abonoId: string): Promise<string[]> {
    return this.vigentes()
      .filter((aplicacion) => aplicacion.abonoId === abonoId)
      .map(({ cargoId }) => cargoId);
  }

  async buscar(id: string): Promise<AplicacionDeAbono | null> {
    return this.lista.find((aplicacion) => aplicacion.id === id) ?? null;
  }

  async desactivar(id: string): Promise<void> {
    this.lista = this.lista.map((aplicacion) =>
      aplicacion.id === id ? { ...aplicacion, vigente: false } : aplicacion,
    );
  }

  vigentes(): AplicacionDeAbono[] {
    return this.lista.filter(({ vigente }) => vigente);
  }
}

/** Anota las órdenes que Libro de ventas recibiría. */
export class LibroEnMemoria implements LibroDeVentasProcesado {
  ordenes: Array<{ documentoId: string; procesado: boolean }> = [];

  async marcar(_operador: Operador, documentoId: string, procesado: boolean): Promise<void> {
    this.ordenes.push({ documentoId, procesado });
  }
}
