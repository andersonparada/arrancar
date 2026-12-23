import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { noAlcanzaElMinimo } from '../../../dominio/avisos-de-precio.js';
import { precioQueRige, type PrecioVigente } from '../../../dominio/reglas-de-precio.js';
import type { FormaDeLaborDto, LaborDto, PrecioQueNoAlcanzaDto } from '../../dto/labor.dto.js';
import type { LocalidadDeLabores } from '../../puertos/puertos-de-labores.js';
import type { DependenciasDePrecios } from './dependencias-de-precios.js';

interface Revision {
  precios: readonly PrecioVigente[];
  localidades: readonly LocalidadDeLabores[];
  /** Hoy y los días en que cambia el mínimo ya cargado. */
  fechas: readonly string[];
}

interface Caso {
  labor: LaborDto;
  forma: FormaDeLaborDto;
  /** Nula: el precio general, que vale en las fincas sin precio propio. */
  localidadId: string | null;
}

/** Dónde vale ese precio: la finca, o para el general las que no tienen el suyo. */
function dondeVale({ forma, localidadId }: Caso, { precios, localidades }: Revision): LocalidadDeLabores[] {
  if (localidadId !== null) return localidades.filter((l) => l.id === localidadId);
  const conPropio = new Set(precios.filter((p) => p.formaDeLaborId === forma.id).map((p) => p.localidadId));
  return localidades.filter((l) => l.activo && !conPropio.has(l.id));
}

export class ListarPreciosQueNoAlcanzan {
  constructor(private readonly dependencias: DependenciasDePrecios) {}

  /** Los precios por día y por hora bajo el mínimo vigente, o bajo uno ya cargado para después. */
  ejecutar(operador: Operador): Promise<PrecioQueNoAlcanzaDto[]> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const labores = (await this.dependencias.consultas.listar()).filter((labor) => labor.activo);
      const revision = await this.revisionDe(operador, labores);
      const resultado: PrecioQueNoAlcanzaDto[] = [];
      for (const caso of casosDe(labores, revision.precios)) {
        const fila = await this.primeraVezQueNoAlcanza(caso, revision);
        if (fila) resultado.push(fila);
      }
      return resultado;
    });
  }

  private async revisionDe(operador: Operador, labores: LaborDto[]): Promise<Revision> {
    const { precios, localidades, reloj, minimos } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    return {
      precios: await precios.vigentes(labores.flatMap((labor) => labor.formas.map((forma) => forma.id))),
      localidades: await localidades.visibles(),
      fechas: [hoy, ...(await minimos.cambiosDespuesDe(hoy))],
    };
  }

  private async primeraVezQueNoAlcanza(caso: Caso, revision: Revision): Promise<PrecioQueNoAlcanzaDto | null> {
    const donde = dondeVale(caso, revision);
    for (const fecha of revision.fechas) {
      const destino = { formaDeLaborId: caso.forma.id, localidadId: caso.localidadId, fecha };
      const rige = precioQueRige(revision.precios, destino);
      if (!rige || rige.localidadId !== caso.localidadId) continue;
      const minimoDiario = await this.dependencias.minimos.diario({
        actividad: caso.labor.actividad,
        departamentos: donde.map((l) => l.departamentoCodigo),
        fecha,
      });
      if (minimoDiario !== null && noAlcanzaElMinimo({ ...caso.forma, precio: rige.precio, minimoDiario })) {
        return filaDe(caso, { precio: rige.precio, minimoDiario, desde: fecha, donde });
      }
    }
    return null;
  }
}

/** Cada forma activa que lleva precio, en general y en cada finca con el suyo. */
function casosDe(labores: LaborDto[], precios: readonly PrecioVigente[]): Caso[] {
  return labores.flatMap((labor) =>
    labor.formas
      .filter((forma) => forma.activo && !forma.usaJornalDeLaPersona && forma.forma !== 'destajo')
      .flatMap((forma) => {
        const propios = precios.filter((p) => p.formaDeLaborId === forma.id);
        return [...new Set(propios.map((p) => p.localidadId))].map((localidadId) => ({ labor, forma, localidadId }));
      }),
  );
}

interface Hallazgo {
  precio: string;
  minimoDiario: string;
  desde: string;
  donde: readonly LocalidadDeLabores[];
}

function filaDe({ labor, forma, localidadId }: Caso, hallazgo: Hallazgo): PrecioQueNoAlcanzaDto {
  const { precio, minimoDiario, desde } = hallazgo;
  return {
    formaDeLaborId: forma.id,
    laborId: labor.id,
    labor: labor.nombre,
    variante: forma.variante,
    forma: forma.forma,
    localidadId,
    localidadNombre: localidadId === null ? null : (hallazgo.donde[0]?.nombre ?? null),
    precio,
    minimoDiario,
    desde,
  };
}
