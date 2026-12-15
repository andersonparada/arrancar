import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DatosDeCargo } from '../../../dominio/cargo-de-depreciacion.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import {
  CampanaNoAbiertaEnElMes,
  CargoDeDepreciacionRepetido,
  CargoInvalido,
  CargoMayorQueLaDepreciacion,
  DepreciacionNoDisponible,
} from '../../../dominio/errores-de-cargos.js';
import {
  CLASES_CON_ACTIVO_DEDICADO,
  RUBRO_DE_MAQUINARIA,
  RUBRO_DE_PLANTACION,
  montoACargar,
} from '../../../dominio/reglas-de-cargos.js';
import type { CargoSolicitado } from '../../dto/cargo-de-depreciacion.dto.js';
import type {
  DatosDelActivo,
  DepreciacionDelActivo,
  ReferenciasDeCargos,
  RepositorioDeCargos,
  ActivosDeCultivos,
} from '../../puertos/cargos-de-depreciacion.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';
import { cicloAbiertoParaLabores } from '../labores/dependencias-de-labores.js';

const nombreDe = (activo: DatosDelActivo): string => `${activo.codigo} · ${activo.descripcion}`;
const minuscula = (texto: string): string => texto.charAt(0).toLowerCase() + texto.slice(1);

/** Lo que sale de revisar un cargo pedido: sus datos, el ciclo bloqueado (si hay) y el activo. */
export interface CargoPreparado {
  datos: DatosDeCargo;
  ciclo: Ciclo | null;
  activo: DatosDelActivo;
}

type Piezas = {
  ciclos: RepositorioCiclos;
  repositorio: RepositorioDeCargos;
  activos: ActivosDeCultivos;
  referencias: ReferenciasDeCargos;
};

/** Lo que ya se sabe del mes y de la localidad cuando se revisa cada activo. */
export interface ContextoDeCargo {
  localidadId: string;
  mes: string;
  fecha: string;
  depreciaciones: Map<string, DepreciacionDelActivo>;
  activos: Map<string, DatosDelActivo>;
}

/** Revisa que se pueda cargar la depreciación pedida de un activo y arma los datos del cargo (§5.11 b). */
export class PreparadorDeCargo {
  constructor(private readonly piezas: Piezas) {}

  /**
   * Orden: activo y su depreciación del mes (cerrada y de la localidad), candado del activo, destino (campaña, bolsa o
   * ciclo), que no esté repetido, monto contra lo que falta y rubro. Todo dentro de la unidad de trabajo del caso de uso.
   * @throws RecursoNoEncontrado si el activo, el ciclo o el rubro no existen o el operador no los ve.
   * @throws DepreciacionNoDisponible, CampanaNoAbiertaEnElMes, CargoDeDepreciacionRepetido,
   *   CargoMayorQueLaDepreciacion o CargoInvalido si no se puede cargar eso.
   * @throws LaborDeCicloCerrado si el ciclo está cerrado o anulado.
   */
  async preparar(contexto: ContextoDeCargo, pedido: CargoSolicitado): Promise<CargoPreparado> {
    const { activo, depreciacion } = this.activoYDepreciacion(contexto, pedido.activoFijoId);
    await this.piezas.repositorio.bloquearActivo(activo.activoId);
    const ciclo = await this.destino({ activo, pedido, contexto });
    const cicloId = ciclo?.id.valor ?? null;
    const { mes } = contexto;
    if (await this.piezas.repositorio.existeVigente({ activoFijoId: activo.activoId, mes, cicloId }))
      throw new CargoDeDepreciacionRepetido(
        `${nombreDe(activo)}: ya tiene cargada su depreciación de ese mes en ese destino.`,
      );
    const montoCentavos = await this.monto({ activo, depreciacion, pedido, mes });
    const rubroId = await this.rubro({ activo, pedido });
    const forma = pedido.monto === null ? 'automatica' : 'manual';
    const { localidadId, fecha } = contexto;
    return {
      datos: { activoFijoId: activo.activoId, mes, fecha, localidadId, cicloId, rubroId, montoCentavos, forma },
      ciclo,
      activo,
    };
  }

  private activoYDepreciacion(contexto: ContextoDeCargo, activoId: string) {
    const activo = contexto.activos.get(activoId);
    const depreciacion = contexto.depreciaciones.get(activoId);
    if (!activo || !depreciacion) throw new RecursoNoEncontrado('El activo');
    if (depreciacion.localidadId !== contexto.localidadId)
      throw new CargoInvalido('El activo no es de la localidad del cargo.');
    if (!depreciacion.cerrada) throw new DepreciacionNoDisponible();
    return { activo, depreciacion };
  }

  /** La plantación va a su campaña abierta; un activo dedicado, al ciclo elegido o a la bolsa. */
  private async destino(entrada: {
    activo: DatosDelActivo;
    pedido: CargoSolicitado;
    contexto: ContextoDeCargo;
  }): Promise<Ciclo | null> {
    const { activo, pedido, contexto } = entrada;
    if (activo.plantacionId !== null) return this.campana({ plantacionId: activo.plantacionId, pedido, contexto });
    if (pedido.cicloId === null) return null;
    const ciclo = await cicloAbiertoParaLabores(this.piezas.ciclos, pedido.cicloId);
    const { localidadId, clase } = ciclo.instantanea();
    if (localidadId !== contexto.localidadId) throw new CargoInvalido('El ciclo es de otra localidad.');
    if (!CLASES_CON_ACTIVO_DEDICADO.includes(clase))
      throw new CargoInvalido('Un activo dedicado solo carga su depreciación a ciclos anuales o productivos.');
    return ciclo;
  }

  private async campana(entrada: {
    plantacionId: string;
    pedido: CargoSolicitado;
    contexto: ContextoDeCargo;
  }): Promise<Ciclo> {
    const { plantacionId, pedido, contexto } = entrada;
    const abierta = await this.piezas.activos.campanaAbierta({ plantacionId, mes: contexto.mes });
    if (!abierta) throw new CampanaNoAbiertaEnElMes();
    if (pedido.cicloId !== null && pedido.cicloId !== abierta.cicloId)
      throw new CargoInvalido('La depreciación de una plantación va a su campaña abierta.');
    return cicloAbiertoParaLabores(this.piezas.ciclos, abierta.cicloId);
  }

  private async monto(entrada: {
    activo: DatosDelActivo;
    depreciacion: DepreciacionDelActivo;
    pedido: CargoSolicitado;
    mes: string;
  }) {
    const { activo, depreciacion, pedido, mes } = entrada;
    const cargadoCentavos = await this.piezas.repositorio.cargadoVigente({ activoFijoId: depreciacion.activoId, mes });
    try {
      return montoACargar({
        depreciacionCentavos: depreciacion.montoCentavos,
        cargadoCentavos,
        pedidoCentavos: pedido.monto === null ? null : aCentavos(pedido.monto),
      });
    } catch (error) {
      if (error instanceof CargoDeDepreciacionRepetido)
        throw new CargoDeDepreciacionRepetido(`${nombreDe(activo)}: ${minuscula(error.message)}`);
      if (error instanceof CargoMayorQueLaDepreciacion)
        throw new CargoMayorQueLaDepreciacion(`${nombreDe(activo)}: ${minuscula(error.message)}`);
      throw error;
    }
  }

  /** El rubro elegido (activo) o el de la plantación («Otros») o la maquinaria («Preparación de tierra»). */
  private async rubro({ activo, pedido }: { activo: DatosDelActivo; pedido: CargoSolicitado }): Promise<string> {
    const { referencias } = this.piezas;
    if (pedido.rubroId !== null) {
      if (!(await referencias.rubroActivo(pedido.rubroId))) throw new RecursoNoEncontrado('El rubro');
      return pedido.rubroId;
    }
    const nombre = activo.plantacionId === null ? RUBRO_DE_MAQUINARIA : RUBRO_DE_PLANTACION;
    const rubro = await referencias.rubroPorNombre(nombre);
    if (!rubro) throw new CargoInvalido(`Elija el rubro del cargo: la empresa no tiene el rubro «${nombre}».`);
    return rubro.id;
  }
}
