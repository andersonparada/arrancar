import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { exigirMesDeCargo, RUBRO_DE_MAQUINARIA, RUBRO_DE_PLANTACION } from '../../../dominio/reglas-de-cargos.js';
import type {
  AvisoDeCargo,
  MotivoDeNoCarga,
  PropuestaDeCargosDto,
  RenglonDePropuestaDto,
  VistaDeCargos,
} from '../../dto/cargo-de-depreciacion.dto.js';
import type {
  CampanaAbierta,
  DatosDelActivo,
  DepreciacionDelActivo,
  RubroPorOmision,
} from '../../puertos/cargos-de-depreciacion.js';
import { exigirCostos } from '../asignaciones/dependencias-de-asignaciones.js';
import { avisosDeFecha, fechaContableDelCargo, type DependenciasDeCargos } from './dependencias-de-cargos.js';

export class ProponerCargosDeDepreciacion {
  constructor(private readonly dependencias: DependenciasDeCargos) {}

  /**
   * Arma, sin guardar nada, lo que se cargaría de la depreciación del mes: un renglón por cada activo de la localidad con
   * su depreciación (la que cerró Activos fijos), lo ya cargado y su destino (la plantación a su campaña abierta; lo
   * demás, a la bolsa). El usuario confirma los activos de la finca (maquinaria, galera, plantación) y no los demás.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   * @throws RecursoNoEncontrado si la localidad no existe o el operador no la ve.
   * @throws CargoInvalido si el mes no es el primer día de un mes.
   */
  ejecutar(
    operador: Operador,
    entrada: { localidadId: string; mes: string; vista: VistaDeCargos },
  ): Promise<PropuestaDeCargosDto> {
    const { unidadDeTrabajo, referencias, depreciacion } = this.dependencias;
    const { localidadId, mes } = entrada;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      exigirMesDeCargo(mes);
      if (!(await referencias.localidadVisible(localidadId))) throw new RecursoNoEncontrado('La localidad');
      const filas = await depreciacion.delMes(operador, { localidadId, mes });
      const fecha = await fechaContableDelCargo(this.dependencias, { operador, mes });
      const renglones = await this.renglones({ filas, mes });
      const avisos = [...avisosDeFecha(fecha), ...avisosDeMesVacio(renglones), ...avisosDeCargadoDeMas(renglones)];
      return { localidadId, mes, fecha: fecha.fecha, renglones, avisos };
    });
  }

  private async renglones(entrada: { filas: DepreciacionDelActivo[]; mes: string }): Promise<RenglonDePropuestaDto[]> {
    const { filas, mes } = entrada;
    const activos = await this.dependencias.activos.datosDe(filas.map((fila) => fila.activoId));
    const renglones: RenglonDePropuestaDto[] = [];
    for (const fila of filas) {
      const activo = activos.get(fila.activoId);
      if (activo) renglones.push(await this.renglon({ fila, activo, mes }));
    }
    return renglones.sort((a, b) => a.activoCodigo.localeCompare(b.activoCodigo));
  }

  private async renglon(entrada: {
    fila: DepreciacionDelActivo;
    activo: DatosDelActivo;
    mes: string;
  }): Promise<RenglonDePropuestaDto> {
    const { fila, activo, mes } = entrada;
    const cargado = await this.dependencias.repositorio.cargadoVigente({ activoFijoId: activo.activoId, mes });
    const destino = await this.destino({ activo, mes });
    const sinCampana = activo.plantacionId !== null && destino.cicloId === null;
    return {
      ...datosDelRenglon({ fila, activo, cargado }),
      ...destino,
      motivoDeNoCarga: motivoDeNoCarga({ fila, cargado, sinCampana, enCampana: activo.plantacionId !== null }),
    };
  }

  /** La campaña abierta de la plantación (si es una) y el rubro por omisión del activo. */
  private async destino({ activo, mes }: { activo: DatosDelActivo; mes: string }) {
    const { activos, referencias } = this.dependencias;
    const { plantacionId } = activo;
    const campana = plantacionId ? await activos.campanaAbierta({ plantacionId, mes }) : null;
    const rubro = await referencias.rubroPorNombre(plantacionId ? RUBRO_DE_PLANTACION : RUBRO_DE_MAQUINARIA);
    return { ...deLaCampana(campana), ...delRubro(rubro) };
  }
}

const deLaCampana = (campana: CampanaAbierta | null) => ({
  cicloId: campana?.cicloId ?? null,
  cicloCodigo: campana?.codigo ?? null,
});

const delRubro = (rubro: RubroPorOmision | null) => ({
  rubroId: rubro?.id ?? null,
  rubroNombre: rubro?.nombre ?? null,
});

function datosDelRenglon(entrada: { fila: DepreciacionDelActivo; activo: DatosDelActivo; cargado: number }) {
  const { fila, activo, cargado } = entrada;
  return {
    activoFijoId: activo.activoId,
    activoCodigo: activo.codigo,
    activoDescripcion: activo.descripcion,
    depreciacionDelMes: deCentavos(fila.montoCentavos),
    cargado: deCentavos(cargado),
    pendiente: deCentavos(Math.max(fila.montoCentavos - cargado, 0)),
    destino: activo.plantacionId ? ('campana' as const) : ('bolsa' as const),
  };
}

/** Sin renglones: Activos fijos no tiene depreciación calculada de ese mes en la localidad (o no ha cerrado el mes). */
function avisosDeMesVacio(renglones: RenglonDePropuestaDto[]): AvisoDeCargo[] {
  if (renglones.length > 0) return [];
  return [
    {
      codigo: 'sin_depreciacion_cerrada',
      mensaje:
        'Activos fijos no tiene depreciación cerrada de ese mes en esta localidad: ciérrela primero para cargarla.',
    },
  ];
}

/**
 * Lo vigente de un activo en el mes supera su depreciación vigente: pasa si Activos fijos reabrió el mes con Cultivos
 * apagado (CU-6f). Se avisa para que quien vuelva a encender el módulo anule esos cargos.
 */
function avisosDeCargadoDeMas(renglones: RenglonDePropuestaDto[]): AvisoDeCargo[] {
  const codigos = renglones.filter((r) => r.motivoDeNoCarga === 'cargado_de_mas').map((r) => r.activoCodigo);
  if (codigos.length === 0) return [];
  return [
    {
      codigo: 'cargado_de_mas',
      mensaje: `Hay más depreciación cargada que la vigente en Activos fijos (${codigos.join(', ')}): anule esos cargos y cárguelos de nuevo.`,
    },
  ];
}

function motivoDeNoCarga(entrada: {
  fila: DepreciacionDelActivo;
  cargado: number;
  sinCampana: boolean;
  enCampana: boolean;
}): MotivoDeNoCarga {
  const { fila, cargado, sinCampana, enCampana } = entrada;
  if (cargado > fila.montoCentavos) return 'cargado_de_mas';
  if (!fila.cerrada) return 'mes_sin_cerrar';
  if (fila.montoCentavos <= 0) return 'sin_depreciacion';
  if (cargado >= fila.montoCentavos) return 'ya_cargada';
  if (sinCampana) return 'campana_no_abierta_en_el_mes';
  // La plantación solo tiene un destino (su campaña): con algo ya cargado ahí, el resto no se puede repartir.
  return enCampana && cargado > 0 ? 'campana_ya_cargada' : null;
}
