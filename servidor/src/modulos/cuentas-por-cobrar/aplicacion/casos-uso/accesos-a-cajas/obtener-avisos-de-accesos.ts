import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { AvisoDeAccesoDto, CajaSinSuBodega } from '../../dto/avisos-de-accesos.dto.js';
import type { BodegasDeLasCajas } from '../../puertos/bodegas-de-las-cajas.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  bodegas: BodegasDeLasCajas;
  permisosDeUsuario: PermisosDeUsuario;
}

const PERMISO_VER_TODAS_LAS_BODEGAS = 'inventarios.bodegas.ver-todas';

const aviso = ({ cajaId, caja, bodega }: CajaSinSuBodega): AvisoDeAccesoDto => ({
  codigo: 'usuario_sin_bodega_de_la_caja',
  cajaId,
  mensaje: `Tiene la caja «${caja}» pero no la bodega ${bodega ? `«${bodega}»` : 'de la que descarga'}: asígnesela en Inventarios para que pueda vender lo que lleva existencia.`,
});

export class ObtenerAvisosDeAccesos extends CasoDeUsoConFuncion<string, AvisoDeAccesoDto[], AsignacionesDelUsuario> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected override antesDeAbrir(operador: Operador, usuarioId: string): Promise<AsignacionesDelUsuario> {
    return this.dependencias.permisosDeUsuario.enCuenta(usuarioId, operador.cuentaId);
  }

  /** Lo que conviene advertir al asignar cajas a un usuario: cajas cuya bodega no puede usar. */
  protected async correr(
    _operador: Operador,
    usuarioId: string,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<AvisoDeAccesoDto[]> {
    if (tienePermiso(asignaciones, PERMISO_VER_TODAS_LAS_BODEGAS)) return [];
    return (await this.dependencias.bodegas.sinAsignar(usuarioId)).map(aviso);
  }
}
