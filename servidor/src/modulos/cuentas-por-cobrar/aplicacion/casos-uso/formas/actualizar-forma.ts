import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FormaDeVentaDto, SolicitudDeForma } from '../../dto/forma-de-venta.dto.js';
import {
  exigirPermisoDeControl,
  formaExistente,
  alcanceDeFormaAlCambiar,
  exigirVerTodasParaCambiarElAlcanceGeneral,
  type DependenciasDeFormas,
  type PermisosParaForma,
} from './dependencias-de-formas.js';

interface CambioDeForma extends PermisosParaForma {
  formaId: string;
  solicitud: SolicitudDeForma;
}

export class ActualizarForma {
  constructor(private readonly dependencias: DependenciasDeFormas) {}

  /**
   * Cambia nombre, título, plantilla, crédito, cajas y usuarios, o inactiva o reactiva; sin tocar las ventas pasadas, que
   * guardan su foto. Las cajas que quien edita no ve se conservan y no se pueden cambiar. Todo cambio queda en la auditoría (`configurar`) con el antes y el después. El prefijo se cambia en
   * la numeración, no aquí.
   * @throws RecursoNoEncontrado, FormaInvalida, TituloNoPermitido, CajaNoEncontrada o AccesoDenegado.
   */
  ejecutar(operador: Operador, { formaId, solicitud, ...permisos }: CambioDeForma): Promise<FormaDeVentaDto> {
    const { unidadDeTrabajo, repositorio, consultas, referencias, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const forma = await formaExistente(repositorio, formaId);
      const anterior = await consultas.obtener(formaId);
      await exigirPermisoDeControl(referencias, operador.empresaId, permisos);
      exigirVerTodasParaCambiarElAlcanceGeneral(operador, { anterior, solicitud });
      const cajasDeAntes = anterior.cajas;
      forma.cambiarDatos(await alcanceDeFormaAlCambiar(referencias, operador.empresaId, { cajasDeAntes, solicitud }));
      await repositorio.guardar(forma);
      const actual = await consultas.obtener(formaId);
      const entrada = { recurso: 'cuentas-por-cobrar.formas', registroId: formaId };
      if (JSON.stringify(anterior) !== JSON.stringify(actual)) {
        await auditoria.registrar({ ...entrada, accion: 'configurar', anterior: { antes: anterior, despues: actual } });
      }
      await auditarCambioDeEstado(auditoria, {
        ...entrada,
        anterior,
        activoAntes: anterior.activa,
        activoDespues: actual.activa,
      });
      return actual;
    });
  }
}
