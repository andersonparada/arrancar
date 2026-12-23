import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { avisosDelCastigo } from '../../../dominio/avisos-de-castigo.js';
import { claseDelCargo, exigirCargoCastigable } from '../../../dominio/castigo.js';
import { etiquetaDe } from '../../../dominio/documento-por-cobrar.js';
import type { DependenciasDeCastigos } from '../../apoyo/castigos/dependencias-de-castigos.js';
import { leerCastigo } from '../../apoyo/castigos/leer-castigo.js';
import { castigoDto, type CastigoDto } from '../../dto/castigo.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import type { FiltroDeCastigos } from '../../puertos/puertos-de-castigos.js';

export interface PeticionDeLista {
  filtro: FiltroDeCastigos;
  paginacion: { pagina: number; limite: number };
}

/** La lista de castigos, con lo recuperado de cada uno. */
export class ListarCastigos extends CasoDeUsoConFuncion<PeticionDeLista, { filas: CastigoDto[]; total: number }> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeCastigos) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, { filtro, paginacion }: PeticionDeLista) {
    const { lecturas, castigos, empresa } = this.dependencias;
    const { filas, total } = await lecturas.listar(filtro, paginacion);
    const recuperaciones = await castigos.recuperaciones(filas.map(({ id }) => id));
    const inscrita = await empresa.estaInscrita(operador.empresaId);
    return { filas: filas.map((fila) => castigoDto(fila, recuperaciones, inscrita)), total };
  }
}

/** La ficha de un castigo. */
export class ObtenerCastigo extends CasoDeUsoConFuncion<string, CastigoDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeCastigos) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado */
  protected correr(operador: Operador, id: string): Promise<CastigoDto> {
    return leerCastigo(this.dependencias, operador, id);
  }
}

/** Lo que la ventana muestra antes de castigar: cuánto se debe y qué advertir. */
export interface PropuestaDeCastigo {
  cargoId: string;
  documento: string;
  clienteNombre: string;
  saldo: string;
  fechaMinima: string;
  avisos: string[];
}

export class ProponerCastigo extends CasoDeUsoConFuncion<string, PropuestaDeCastigo> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeCastigos) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado, CargoNoDisponible */
  protected async correr(operador: Operador, cargoId: string): Promise<PropuestaDeCastigo> {
    const { consultas, castigos, empresa, reloj } = this.dependencias;
    const fila = await consultas.buscar(cargoId);
    if (!fila) throw new RecursoNoEncontrado('El documento');
    const { documento } = fila;
    exigirCargoCastigable(documento);
    const recuperadas = await castigos.fechasDeRecuperacionDelCargo(cargoId);
    const datos = {
      clase: claseDelCargo(documento),
      inscrita: await empresa.estaInscrita(operador.empresaId),
      regimenIsr: await empresa.regimenIsr(operador.empresaId, await reloj.hoy(operador)),
    };
    return {
      cargoId,
      documento: etiquetaDe(documento),
      clienteNombre: fila.clienteNombre,
      saldo: deCentavos(fila.saldoCentavos),
      fechaMinima: [documento.fechaEmision, ...recuperadas].sort().at(-1)!,
      avisos: avisosDelCastigo(datos),
    };
  }
}
