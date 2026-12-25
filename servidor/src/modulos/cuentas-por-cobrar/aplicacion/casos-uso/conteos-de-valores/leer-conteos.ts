import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DependenciasDeConteos } from '../../apoyo/conteos/dependencias-de-conteos.js';
import { conteoConCifrasDto, conteoSinCifrasDto, type ConteoDeValoresDto } from '../../dto/conteo-de-valores.dto.js';
import type { FilaDeConteo } from '../../puertos/puertos-de-conteos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import { tienePermiso } from '../../tiene-permiso.js';

/** Quién ve cuánto se esperaba: quien ve los saldos o quien ajusta. */
const PERMISOS_QUE_VEN_LAS_CIFRAS = [
  'cuentas-por-cobrar.reportes-de-cartera.ver',
  'cuentas-por-cobrar.ajustes-de-conteo.crear',
  'cuentas-por-cobrar.ajustes-de-conteo.anular',
];

type Dependencias = Pick<DependenciasDeConteos, 'guardia' | 'conteos' | 'ajustes' | 'permisosDeUsuario'>;

async function vistaPara(
  { ajustes, permisosDeUsuario }: Dependencias,
  { usuarioId, cuentaId }: Operador,
  filas: FilaDeConteo[],
): Promise<ConteoDeValoresDto[]> {
  const asignaciones = await permisosDeUsuario.enCuenta(usuarioId, cuentaId);
  if (!PERMISOS_QUE_VEN_LAS_CIFRAS.some((permiso) => tienePermiso(asignaciones, permiso))) {
    return filas.map((fila) => conteoSinCifrasDto(fila, usuarioId));
  }
  const deEllos = await ajustes.deLosConteos(filas.map(({ conteo }) => conteo.id));
  return filas.map((fila) => conteoConCifrasDto(fila, deEllos));
}

/** Los conteos del dinero guardado, del más nuevo al más antiguo. */
export class ListarConteos extends CasoDeUsoConFuncion<
  { pagina: number; limite: number },
  { filas: ConteoDeValoresDto[]; total: number }
> {
  readonly requisito = exento('Solo lee');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, paginacion: { pagina: number; limite: number }) {
    const { filas, total } = await this.dependencias.conteos.listar(paginacion);
    return { filas: await vistaPara(this.dependencias, operador, filas), total };
  }
}

export class ObtenerConteo extends CasoDeUsoConFuncion<string, ConteoDeValoresDto> {
  readonly requisito = exento('Solo lee');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado */
  protected async correr(operador: Operador, id: string): Promise<ConteoDeValoresDto> {
    const fila = await this.dependencias.conteos.buscar(id);
    if (!fila) throw new RecursoNoEncontrado('El conteo');
    const [vista] = await vistaPara(this.dependencias, operador, [fila]);
    return vista!;
  }
}
