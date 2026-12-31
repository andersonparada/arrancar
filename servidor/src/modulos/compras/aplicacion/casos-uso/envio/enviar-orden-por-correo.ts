import type { BandejaDeSalida, MensajePorEncolar } from '../../../../core/correo/aplicacion/bandeja-de-salida.js';
import { DireccionDeEnvio } from '../../../../core/correo/dominio/direccion-de-envio.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { destinatariosDe, type DestinatarioPosible } from '../../../dominio/destinatarios.js';
import { nombreDelPdf, numeroDeOrden } from '../../../dominio/texto-de-la-orden.js';
import type { PapelDeOrden, PedidoDeCorreo } from '../../dto/papel.dto.js';
import { OrdenSinEnviar } from '../../errores.js';
import type { GeneradorDePdfDeOrden } from '../../puertos/envio.js';
import { RECURSO_DE_ORDENES } from '../ordenes/dependencias.js';
import { papelDe, type DependenciasDelPapel } from './papel-de-la-orden.js';

export const TIPO_DE_CORREO_DE_ORDEN = 'compras.orden_de_compra';

const ASUNTO = 'Orden de compra {numero} de {empresa}';
const MENSAJE =
  'Buen día, {proveedor}:\n\nAdjuntamos la orden de compra {numero}.{reemplaza}\n\nPor favor confírmenos que la recibió.\n\n{empresa}';

type Dependencias = DependenciasDelPapel & { generador: GeneradorDePdfDeOrden; bandeja: BandejaDeSalida };

export class EnviarOrdenPorCorreo {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * La orden en PDF, con precios, a correos ya registrados del proveedor; entra a la bandeja de salida.
   * @throws RecursoNoEncontrado, OrdenSinEnviar, DireccionNoUtilizable, CupoDeCorreosAgotado.
   */
  ejecutar(operador: Operador, { ordenId, destinatarios }: PedidoDeCorreo): Promise<void> {
    const { unidadDeTrabajo, datos, bandeja } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const papel = await papelDe(this.dependencias, operador, { ordenId, vePrecios: true });
      if (papel.orden.estado !== 'vigente') throw new OrdenSinEnviar();
      const posibles = destinatariosDe(await datos.correosDe(operador, papel.orden.proveedorId));
      const elegidos = destinatarios.map((pedido) => escoger(posibles, pedido));
      await bandeja.encolar(operador, await this.mensaje(papel, elegidos));
    });
  }

  private async mensaje(papel: PapelDeOrden, elegidos: DestinatarioPosible[]): Promise<MensajePorEncolar> {
    const { orden, empresa } = papel;
    const responderA = empresa.correo && DireccionDeEnvio.esUtilizable(empresa.correo) ? empresa.correo : null;
    const contenido = await this.dependencias.generador.generar(papel);
    return {
      tipo: TIPO_DE_CORREO_DE_ORDEN,
      origen: { recurso: RECURSO_DE_ORDENES, registroId: orden.id },
      empresa: empresa.nombre,
      responderA,
      destinatarios: elegidos.map(({ direccion, nombre, origen, origenId }) => ({
        ...{ direccion, nombre, origen, origenId },
        clase: 'para',
      })),
      plantilla: plantillaDe(papel),
      adjunto: { nombre: nombreDelPdf(orden), contenido },
    };
  }
}

const plantillaDe = ({ orden, empresa }: PapelDeOrden) => ({
  asunto: ASUNTO,
  mensaje: MENSAJE,
  marcadoresDelAsunto: ['numero', 'empresa'],
  marcadoresDelMensaje: ['numero', 'empresa', 'proveedor', 'reemplaza'],
  valores: {
    numero: numeroDeOrden(orden),
    empresa: empresa.nombre,
    proveedor: orden.proveedorNombre,
    reemplaza: orden.version > 1 ? ` Es la versión ${orden.version} y reemplaza la anterior.` : '',
  },
});

/** Nunca una dirección escrita en la petición: solo un registro del proveedor de la orden. */
function escoger(posibles: DestinatarioPosible[], pedido: PedidoDeCorreo['destinatarios'][number]) {
  const hallado = posibles.find((p) => p.origen === pedido.origen && p.origenId === pedido.origenId);
  if (!hallado) throw new RecursoNoEncontrado('El destinatario');
  return hallado;
}
