import type { CambioDeCierreDto } from '../aplicacion/dto/cierre.dto.js';
import type { CierresDeGanaderia } from '../aplicacion/puertos/cierres-de-ganaderia.js';
import type { CambioDeCierre } from '../dominio/cierre.js';

/** El historial de cierres en memoria; lo más reciente primero, como el real. */
export class CierresEnMemoria implements CierresDeGanaderia {
  private readonly filas: CambioDeCierreDto[] = [];

  /** `cerradoHasta` deja a Ganadería cerrada hasta esa fecha desde el principio de la prueba. */
  constructor(cerradoHasta: string | null = null) {
    if (cerradoHasta !== null) void this.agregar({ accion: 'cerrar', cerradoHasta, motivo: null });
  }

  async fechaVigente(): Promise<string | null> {
    return this.filas[0]?.cerradoHasta ?? null;
  }

  async historial(): Promise<CambioDeCierreDto[]> {
    return [...this.filas];
  }

  async agregar({ accion, cerradoHasta, motivo }: CambioDeCierre): Promise<CambioDeCierreDto> {
    const fila = {
      id: crypto.randomUUID(),
      accion,
      cerradoHasta,
      motivo,
      creadoEn: new Date().toISOString(),
      creadoPor: null,
    };
    this.filas.unshift(fila);
    return fila;
  }
}
