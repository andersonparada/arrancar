import type { JornalesRepetidos, LaborRepetidaEnLaBolsa } from '../aplicacion/puertos/repartos.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { FiltrosDeRepartos, RepartoDto } from '../aplicacion/dto/reparto.dto.js';
import type {
  BaseConfigurada,
  BolsaDeLaLocalidad,
  CicloEnMarcha,
  CiclosParaRepartir,
  ConfiguracionDeReparto,
  ConsultasDeRepartos,
  RepositorioDeRepartos,
  SuperficieDeReparto,
  SuperficieUtilDeLaFinca,
} from '../aplicacion/puertos/repartos.js';
import { centesimasATexto } from '../dominio/superficie.js';
import type { LineaDeReparto, Reparto, RepartoId } from '../dominio/reparto.js';

function lineaADto(linea: LineaDeReparto) {
  return {
    cicloId: linea.cicloId,
    cicloCodigo: 'C-1',
    baseCalculada: linea.baseCalculada,
    monto: deCentavos(linea.montoCentavos),
  };
}

function aDto(reparto: Reparto): RepartoDto {
  const p = reparto.instantanea();
  return {
    id: p.id.valor,
    localidadId: p.localidadId,
    mes: p.mes,
    fecha: p.fecha,
    base: p.base,
    deCierre: p.deCierre,
    rubroId: p.rubroId,
    rubroNombre: 'Otros',
    monto: deCentavos(p.montoCentavos),
    superficieUtilM2: p.superficieUtilCentesimas === null ? null : centesimasATexto(p.superficieUtilCentesimas),
    montoNoAbsorbido: deCentavos(p.montoNoAbsorbidoCentavos),
    estado: p.estado,
    fechaDeAnulacion: p.anulacion?.fecha ?? null,
    motivoDeAnulacion: p.anulacion?.motivo ?? null,
    lineas: p.lineas.map(lineaADto),
    avisos: [],
  };
}

/** Repartos en memoria: el repositorio y las consultas de una sola vez. */
export class RepartosEnMemoria implements RepositorioDeRepartos, ConsultasDeRepartos {
  readonly guardados: Reparto[] = [];

  async buscarBloqueando(id: RepartoId): Promise<Reparto | null> {
    return this.guardados.find((reparto) => reparto.id.valor === id.valor) ?? null;
  }

  async agregar(reparto: Reparto): Promise<void> {
    this.guardados.push(reparto);
  }

  async guardarAnulacion(): Promise<void> {}

  async existeVigente(filtro: { localidadId: string; mes: string; deCierre: boolean }): Promise<boolean> {
    return this.guardados
      .map((reparto) => reparto.instantanea())
      .some(
        (p) =>
          p.estado === 'vigente' &&
          p.localidadId === filtro.localidadId &&
          p.mes === filtro.mes &&
          p.deCierre === filtro.deCierre,
      );
  }

  async listar(_filtros: FiltrosDeRepartos): Promise<RepartoDto[]> {
    return this.guardados.map(aDto);
  }

  async obtener(repartoId: string): Promise<RepartoDto> {
    const encontrado = this.guardados.find((reparto) => reparto.id.valor === repartoId);
    if (!encontrado) throw new RecursoNoEncontrado('El reparto');
    return aDto(encontrado);
  }
}

/** Una bolsa con el saldo que se le diga; recuerda qué localidades se bloquearon. */
export class BolsaFija implements BolsaDeLaLocalidad {
  readonly bloqueadas: string[] = [];

  /** Si se dice que hay repartos desde el mes de la asignación. */
  hayRepartos = false;

  constructor(public saldoCentavos_ = 0) {}

  async hayRepartosDesde(): Promise<boolean> {
    return this.hayRepartos;
  }

  async bloquear(localidadId: string): Promise<void> {
    this.bloqueadas.push(localidadId);
  }

  async saldoCentavos(): Promise<number> {
    return this.saldoCentavos_;
  }
}

export class CiclosEnMarchaFijos implements CiclosParaRepartir {
  constructor(public ciclos: CicloEnMarcha[] = []) {}

  async enMarcha(): Promise<CicloEnMarcha[]> {
    return this.ciclos;
  }
}

export class SuperficieUtilFija implements SuperficieUtilDeLaFinca {
  constructor(public centesimas_ = 0) {}

  async consultar(_operador: Operador): Promise<SuperficieDeReparto> {
    return { centesimas: this.centesimas_, avisos: [] };
  }
}

export class ConfiguracionDeRepartoFija implements ConfiguracionDeReparto {
  constructor(public base_: BaseConfigurada = 'superficie_util_por_dias') {}

  async base(): Promise<BaseConfigurada> {
    return this.base_;
  }
}

/** Lo que la prueba diga que está anotado dos veces; nada por omisión. */
export class JornalesRepetidosFijos implements JornalesRepetidos {
  labores: LaborRepetidaEnLaBolsa[] = [];

  async porRepartir(): Promise<LaborRepetidaEnLaBolsa[]> {
    return this.labores;
  }
}
