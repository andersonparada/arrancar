import type { MedioDePagoDto } from '../dto/medio-de-pago.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasMediosDePago {
  listar(): Promise<MedioDePagoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(medioDePagoId: string): Promise<MedioDePagoDto>;
}
