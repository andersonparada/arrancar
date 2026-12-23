import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { equivalenciaPorHora, noAlcanzaElMinimo } from '../../../dominio/avisos-de-precio.js';
import { precioQueRige, type PrecioVigente } from '../../../dominio/reglas-de-precio.js';
import type { FormaDeLaborDto, LaborDto, PrecioQueNoAlcanzaDto } from '../../dto/labor.dto.js';
import type { LocalidadDeLabores } from '../../puertos/puertos-de-labores.js';
import type { DependenciasDePrecios } from './dependencias-de-precios.js';

interface Revision {
  precios: readonly PrecioVigente[];
  localidades: readonly LocalidadDeLabores[];
  /** Hoy y los días en que cambia el mínimo ya cargado o empieza a regir un precio. */
  fechas: readonly string[];
}

interface Caso {
  labor: LaborDto;
  forma: FormaDeLaborDto;
  /** Nula: el precio general, que vale en las fincas sin un precio propio que rija ese día. */
  localidadId: string | null;
}

/** Dónde vale ese precio ese día: la finca, o para el general las que aún no tienen el suyo. */
function dondeVale(
  { forma, localidadId }: Caso,
  { precios, localidades }: Revision,
  fecha: string,
): LocalidadDeLabores[] {
  if (localidadId !== null) return localidades.filter((l) => l.id === localidadId);
  const propios = precios.filter((p) => p.formaDeLaborId === forma.id && p.vigenteDesde <= fecha);
  const conPropio = new Set(propios.map((p) => p.localidadId));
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
        resultado.push(...(await this.losQueNoAlcanzan(caso, revision)));
      }
      return resultado;
    });
  }

  private async revisionDe(operador: Operador, labores: LaborDto[]): Promise<Revision> {
    const { precios, localidades, reloj, minimos } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    const vigentes = await precios.vigentes(labores.flatMap((labor) => labor.formas.map((forma) => forma.id)));
    const inicios = vigentes.map((p) => p.vigenteDesde).filter((desde) => desde > hoy);
    return {
      precios: vigentes,
      localidades: await localidades.visibles(),
      fechas: [...new Set([hoy, ...inicios, ...(await minimos.cambiosDespuesDe(hoy))])].sort(),
    };
  }

  /** Cada precio del caso que se queda corto, con el primer día en que pasa. */
  private async losQueNoAlcanzan(caso: Caso, revision: Revision): Promise<PrecioQueNoAlcanzaDto[]> {
    const filas = new Map<string, PrecioQueNoAlcanzaDto>();
    for (const fecha of revision.fechas) {
      const destino = { formaDeLaborId: caso.forma.id, localidadId: caso.localidadId, fecha };
      const rige = precioQueRige(revision.precios, destino);
      if (!rige || rige.localidadId !== caso.localidadId || filas.has(rige.id)) continue;
      const donde = dondeVale(caso, revision, fecha);
      const minimoDiario = await this.dependencias.minimos.diario({
        actividad: caso.labor.actividad,
        departamentos: donde.map((l) => l.departamentoCodigo),
        fecha,
      });
      if (minimoDiario !== null && noAlcanzaElMinimo({ ...caso.forma, precio: rige.precio, minimoDiario })) {
        filas.set(rige.id, filaDe(caso, { precio: rige.precio, minimoDiario, desde: fecha, donde }));
      }
    }
    return [...filas.values()];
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
    porHora: forma.forma === 'hora' ? equivalenciaPorHora(precio, minimoDiario) : null,
    desde,
  };
}
