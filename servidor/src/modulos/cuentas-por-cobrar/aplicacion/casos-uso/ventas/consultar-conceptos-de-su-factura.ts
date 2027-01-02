import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { ConceptosDeSuFactura } from '../../apoyo/ventas/con-factura/conceptos-de-su-factura.js';
import type { ConceptosDeSuFacturaDto } from '../../dto/conceptos-de-su-factura.dto.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { ModuloDeFacturas } from '../../puertos/puertos-de-facturas.js';
import type { ConsultasDeVentas } from '../../puertos/puertos-de-ventas.js';
import { tienePermiso } from '../../tiene-permiso.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  permisosDeUsuario: PermisosDeUsuario;
  moduloDeFacturas: ModuloDeFacturas;
  consultas: Pick<ConsultasDeVentas, 'obtener'>;
  conceptos: Pick<ConceptosDeSuFactura, 'porElegir' | 'inactivos'>;
}

/** Los productos vendidos sin concepto de ingreso y los conceptos que se pueden elegir para cada uno. */
export class ConsultarConceptosDeSuFactura extends CasoDeUsoConFuncion<
  { ventaId: string },
  ConceptosDeSuFacturaDto,
  AsignacionesDelUsuario
> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected override antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    return this.dependencias.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
  }

  /** @throws AccesoDenegado y RecursoNoEncontrado, como al registrar la factura. */
  protected async correr(
    operador: Operador,
    { ventaId }: { ventaId: string },
    asignaciones: AsignacionesDelUsuario,
  ): Promise<ConceptosDeSuFacturaDto> {
    if (!tienePermiso(asignaciones, 'cuentas-por-cobrar.ventas.ver')) throw new AccesoDenegado();
    await this.dependencias.moduloDeFacturas.exigirActivo(operador);
    await this.dependencias.consultas.obtener(ventaId);
    const { conceptos } = this.dependencias;
    const productos = await conceptos.porElegir(operador, ventaId);
    return { productos, inactivos: await conceptos.inactivos(ventaId) };
  }
}
