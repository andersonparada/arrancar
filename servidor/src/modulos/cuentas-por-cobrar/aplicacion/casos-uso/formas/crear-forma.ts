import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { FormaDeVenta } from '../../../dominio/forma-de-venta.js';
import { NumeracionDeControl } from '../../../dominio/numeracion-de-control.js';
import type { FormaDeVentaDto, SolicitudDeFormaNueva } from '../../dto/forma-de-venta.dto.js';
import { exigirNumeracionUnica } from '../../apoyo/numeraciones/unicidad-de-numeraciones.js';
import {
  exigirPermisoDeControl,
  verificarAlcanceDeForma,
  type DependenciasDeFormas,
  type PermisosParaForma,
} from '../../apoyo/formas/dependencias-de-formas.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

interface AltaDeForma extends PermisosParaForma {
  solicitud: SolicitudDeFormaNueva;
}

export class CrearForma extends CasoDeUsoConFuncion<AltaDeForma, FormaDeVentaDto> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeFormas) {
    super(dependencias.guardia);
  }

  /**
   * Crea la forma de control y, en la misma transacción, su numeración general con el prefijo escrito (parte de la forma:
   * basta `formas.crear`). Las dos quedan en la auditoría (`configurar`), la forma con sus cajas y usuarios.
   * @throws FormaInvalida, PrefijoInvalido o TituloNoPermitido si no cumple las reglas del dominio.
   * @throws AccesoDenegado en una empresa inscrita sin el permiso de configurar formas de control.
   * @throws RecursoDuplicado si repite el nombre o el prefijo.
   */
  protected async correr(operador: Operador, { solicitud, ...permisos }: AltaDeForma): Promise<FormaDeVentaDto> {
    const { repositorio, consultas, referencias } = this.dependencias;
    const { prefijo, ...datos } = solicitud;
    const forma = FormaDeVenta.crear(Identificador.desde(operador.empresaId), datos);
    await exigirPermisoDeControl(referencias, operador.empresaId, permisos);
    await verificarAlcanceDeForma(referencias, operador.empresaId, datos);
    await repositorio.agregar(forma);
    await this.crearNumeracionGeneral(forma, prefijo);
    const creada = await consultas.obtener(forma.id.valor);
    await this.dependencias.auditoria.registrar({
      recurso: 'cuentas-por-cobrar.formas',
      registroId: creada.id,
      accion: 'configurar',
      anterior: { antes: null, despues: creada },
    });
    return creada;
  }

  private async crearNumeracionGeneral(forma: FormaDeVenta, prefijo: string): Promise<void> {
    const { numeraciones, consultasDeNumeraciones, auditoria } = this.dependencias;
    const { empresaId, nombre } = forma.instantanea();
    const general = NumeracionDeControl.crear(empresaId, {
      nombre: `Numeración de ${nombre}`.slice(0, 80),
      documento: 'venta',
      formaId: forma.id.valor,
      cajaId: null,
      prefijo,
      activa: true,
    });
    await exigirNumeracionUnica(numeraciones, general);
    await numeraciones.agregar(general);
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.numeraciones',
      registroId: general.id.valor,
      accion: 'configurar',
      anterior: { antes: null, despues: await consultasDeNumeraciones.obtener(general.id.valor) },
    });
  }
}
