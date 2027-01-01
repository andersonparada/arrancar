import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { destinatariosDe } from '../../../dominio/destinatarios.js';
import { textoDeLaOrden } from '../../../dominio/texto-de-la-orden.js';
import type { EnvioDeOrdenDto } from '../../dto/papel.dto.js';
import { OrdenSinEnviar } from '../../errores.js';
import { papelDe, type DependenciasDelPapel, type PedidoDePapel } from './papel-de-la-orden.js';

export class PrepararEnvioDeOrden {
  constructor(private readonly dependencias: DependenciasDelPapel) {}

  /** @throws RecursoNoEncontrado, OrdenSinEnviar. */
  ejecutar(operador: Operador, pedido: PedidoDePapel): Promise<EnvioDeOrdenDto> {
    const { unidadDeTrabajo, datos } = this.dependencias;
    return unidadDeTrabajo.consultar(operador, async () => {
      const { orden, empresa } = await papelDe(this.dependencias, operador, pedido);
      if (orden.estado !== 'vigente') throw new OrdenSinEnviar();
      const correoConfigurado = await datos.correoConfigurado();
      return {
        texto: textoDeLaOrden(empresa.nombre, orden),
        whatsapp: await datos.whatsappDe(orden.proveedorId),
        destinatarios: correoConfigurado ? destinatariosDe(await datos.correosDe(operador, orden.proveedorId)) : [],
        correoConfigurado,
        reemplazaVersion: orden.version > 1 ? orden.version - 1 : null,
      };
    });
  }
}
