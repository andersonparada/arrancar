import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CantidadApartada } from '../../../dominio/apartado-por-perdida.js';
import { deDiezmilesimas } from '../../../dominio/decimales.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { ExistenciaDto, FiltrosDeExistencias } from '../../dto/existencia.dto.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import { existenciaSegunLaVista } from '../../kardex/vista-del-kardex.js';

type Dependencias = Pick<DependenciasDelKardex, 'unidadDeTrabajo' | 'consultas' | 'almacen'>;

const claveDe = (c: Pick<CantidadApartada, 'bodegaId' | 'articuloId' | 'loteId'>): string =>
  `${c.bodegaId}|${c.articuloId}|${c.loteId ?? ''}`;

/** Anota en cada fila lo apartado como pérdida por aprobar (las filas ya vienen solo de las bodegas que se ven). */
function conLoApartado(filas: ExistenciaDto[], apartadas: readonly CantidadApartada[]): ExistenciaDto[] {
  const porClave = new Map<string, bigint>();
  for (const a of apartadas) porClave.set(claveDe(a), (porClave.get(claveDe(a)) ?? 0n) + a.cantidad);
  return filas.map((fila) => {
    const apartado = porClave.get(claveDe(fila));
    return apartado ? { ...fila, apartadoPorPerdida: deDiezmilesimas(apartado) } : fila;
  });
}

export class ListarExistencias {
  constructor(private readonly dependencias: Dependencias) {}

  /** La cantidad por bodega, artículo y lote de las bodegas que el usuario ve; sin `costos.ver`, sin costo ni valor. */
  ejecutar(operador: Operador, filtros: FiltrosDeExistencias, vista: VistaDelKardex): Promise<ExistenciaDto[]> {
    const { unidadDeTrabajo, consultas, almacen } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const filas = await consultas.existencias(filtros);
      const apartadas = await almacen.cantidadesApartadas([...new Set(filas.map((fila) => fila.articuloId))]);
      return conLoApartado(filas, apartadas).map((existencia) => existenciaSegunLaVista(existencia, vista));
    });
  }
}
