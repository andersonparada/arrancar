import type { RepositorioRegistrosDiarios } from '../aplicacion/puertos/repositorio-registros-diarios.js';
import type { RegistroDiario } from '../dominio/registro-diario.js';

/** Los registros diarios en memoria; `usuarioId` es quien registra lo que se agrega. */
export class RegistrosDiariosEnMemoria implements RepositorioRegistrosDiarios {
  private readonly filas: { registro: RegistroDiario; registradoPor: string | null }[] = [];

  usuarioId: string | null = null;

  async agregar(registro: RegistroDiario): Promise<boolean> {
    if (await this.porClave(registro.instantanea().claveDeCaptura)) return false;
    this.filas.push({ registro, registradoPor: this.usuarioId });
    return true;
  }

  async buscar(registroId: string): Promise<RegistroDiario | null> {
    return this.filas.find((f) => f.registro.id.valor === registroId)?.registro ?? null;
  }

  async porClave(clave: string) {
    return this.filas.find((f) => f.registro.instantanea().claveDeCaptura === clave) ?? null;
  }

  async delLote(loteId: string): Promise<RegistroDiario[]> {
    return this.filas.map((f) => f.registro).filter((r) => r.instantanea().loteId === loteId);
  }

  async guardarAnulacion(): Promise<void> {}

  async resumenDelDia(): Promise<[]> {
    return [];
  }
}
