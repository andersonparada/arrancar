import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { PerdidaDto } from '../aplicacion/dto/perdida.dto.js';
import type { ConsultasDePerdidas, RepositorioDePerdidas } from '../aplicacion/puertos/perdidas.js';
import type { Perdida, PerdidaId } from '../dominio/perdida.js';

function aDto(perdida: Perdida): PerdidaDto {
  const p = perdida.instantanea();
  const { id, empresaId, parcelas, montoCentavos, porcentajeCentesimas, anulacion, acta, ...resto } = p;
  return {
    ...resto,
    id: id.valor,
    cicloCodigo: 'C-1',
    superficieAfectadaM2: deCentavos(parcelas.reduce((suma, parcela) => suma + parcela.superficieCentesimas, 0)),
    porcentaje: porcentajeCentesimas === null ? null : deCentavos(porcentajeCentesimas),
    monto: deCentavos(montoCentavos),
    fechaDeAnulacion: anulacion?.fecha ?? null,
    motivoDeAnulacion: anulacion?.motivo ?? null,
    parcelas: parcelas.map((parcela) => ({
      parcelaId: parcela.parcelaId,
      parcelaCodigo: 'P-1',
      superficieM2: deCentavos(parcela.superficieCentesimas),
    })),
    tieneActa: acta !== null,
    avisos: [],
  } as unknown as PerdidaDto;
}

/** Pérdidas en memoria: responden de repositorio y de consultas. */
export class PerdidasEnMemoria implements RepositorioDePerdidas, ConsultasDePerdidas {
  private readonly registros = new Map<string, Perdida>();

  async buscarBloqueando(id: PerdidaId): Promise<Perdida | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(perdida: Perdida): Promise<void> {
    this.registros.set(perdida.id.valor, perdida);
  }

  async guardarActa(perdida: Perdida): Promise<void> {
    this.registros.set(perdida.id.valor, perdida);
  }

  async guardarAnulacion(perdida: Perdida): Promise<void> {
    this.registros.set(perdida.id.valor, perdida);
  }

  async listar(): Promise<PerdidaDto[]> {
    return [...this.registros.values()].map(aDto);
  }

  async obtener(perdidaId: string): Promise<PerdidaDto> {
    const perdida = this.registros.get(perdidaId);
    if (!perdida) throw new RecursoNoEncontrado('La pérdida');
    return aDto(perdida);
  }
}
