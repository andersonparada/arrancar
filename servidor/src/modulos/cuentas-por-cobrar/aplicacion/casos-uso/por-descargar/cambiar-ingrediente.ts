import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CajaSinBodega, LineaNoPendiente, UsuarioSinBodegaDeLaCaja } from '../../../dominio/errores-de-descarga.js';
import { RECURSO_DE_VENTAS } from '../../apoyo/ventas/dependencias-de-ventas.js';
import { CasoDeUsoConFuncion, requiere, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { RepositorioDeCajas } from '../../puertos/puertos-de-cajas.js';
import type { LecturasDeInventarios } from '../../puertos/puertos-de-descarga.js';
import type { PendientesDeDescarga } from '../../puertos/puertos-de-pendientes.js';
import type { OrdenesDeProduccion } from '../../puertos/puertos-de-produccion.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  pendientes: Pick<PendientesDeDescarga, 'bloquear'>;
  cajas: Pick<RepositorioDeCajas, 'buscar'>;
  inventarios: Pick<LecturasDeInventarios, 'veLaBodega'>;
  produccion: Pick<OrdenesDeProduccion, 'cambiarIngrediente'>;
}

export interface SolicitudDeCambio {
  lineaId: string;
  renglonId: string;
  de: string;
  a: string;
}

/** «Usar otro ingrediente» en lo que se hace al momento y está por descargar; después se descarga como siempre. */
export class UsarOtroIngrediente extends CasoDeUsoConFuncion<SolicitudDeCambio, void> {
  readonly requisito = requiere('controlDeExistencias');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /**
   * @throws LineaNoPendiente, RequiereProduccion y EleccionNoPermitida si la receta no admite ese artículo.
   * @throws CajaSinBodega o UsuarioSinBodegaDeLaCaja: cambia lo que lleva quien podría descargarlo.
   */
  protected async correr(operador: Operador, { lineaId, renglonId, de, a }: SolicitudDeCambio): Promise<void> {
    const { pendientes, produccion, auditoria } = this.dependencias;
    const linea = await pendientes.bloquear(lineaId);
    if (!linea || linea.descarga !== 'receta') throw new LineaNoPendiente();
    await this.exigirSuBodega(linea.cajaId);
    await produccion.cambiarIngrediente(operador, { lineaDeVentaId: lineaId, renglonId, de, a }, linea.descripcion);
    await auditoria.registrar({
      recurso: RECURSO_DE_VENTAS,
      registroId: linea.ventaId,
      accion: 'corregir',
      motivo: 'Se usó otro ingrediente',
      anterior: { lineaId, renglonId, articuloId: de, articuloNuevoId: a },
    });
  }

  private async exigirSuBodega(cajaId: string): Promise<void> {
    const { cajas, inventarios } = this.dependencias;
    const bodegaId = (await cajas.buscar(Identificador.desde<'Caja'>(cajaId)))?.instantanea().bodegaId;
    if (!bodegaId) throw new CajaSinBodega();
    if (!(await inventarios.veLaBodega(bodegaId))) throw new UsuarioSinBodegaDeLaCaja();
  }
}
