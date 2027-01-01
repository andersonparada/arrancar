import { createHash } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { aCantidad, deCantidad } from '../../../dominio/decimales.js';
import { YaHayCorreccionPendiente } from '../../../dominio/errores-de-correccion.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  correccionSegunLaVista,
  type CorreccionDto,
  type SolicitudDeCorreccion,
  type VistaDeCorrecciones,
} from '../../dto/correccion.dto.js';
import { ClaveDeCapturaRepetida, CorreccionNoEncontrada } from '../../errores.js';
import { RECURSO_DE_CORRECCIONES, type DependenciasDeCorrecciones } from './dependencias-de-correcciones.js';
import { RevisorDeCorrecciones } from './revisar-correccion.js';

const huellaDeCaptura = ({ claveDeCaptura: _clave, ...contenido }: SolicitudDeCorreccion) =>
  createHash('sha256').update(JSON.stringify(contenido)).digest('hex');

/** Pide corregir el peso de un lote: no mueve nada hasta que otra persona la apruebe. */
export class PedirCorreccion {
  private readonly revisor: RevisorDeCorrecciones;

  constructor(private readonly dependencias: DependenciasDeCorrecciones) {
    this.revisor = new RevisorDeCorrecciones(dependencias);
  }

  /** @throws ClaveDeCapturaRepetida, YaHayCorreccionPendiente y los de la revisión. */
  ejecutar(operador: Operador, solicitud: SolicitudDeCorreccion, vista: VistaDeCorrecciones): Promise<CorreccionDto> {
    const { unidadDeTrabajo, correcciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await correcciones.bloquearClave(operador.empresaId, solicitud.claveDeCaptura);
      const huella = huellaDeCaptura(solicitud);
      const previa = await correcciones.porClave(solicitud.claveDeCaptura);
      if (previa && previa.huellaDeCaptura !== huella) throw new ClaveDeCapturaRepetida();
      if (previa) return correccionSegunLaVista(previa, vista);
      const id = await this.registrar(operador, solicitud, huella);
      const guardada = await correcciones.buscar(id);
      if (!guardada) throw new CorreccionNoEncontrada();
      const dto = correccionSegunLaVista(guardada, vista);
      await this.anotarEnAuditoria(id, guardada);
      return dto;
    });
  }

  private async registrar(operador: Operador, solicitud: SolicitudDeCorreccion, huella: string): Promise<string> {
    const { correcciones, correlativos, reloj } = this.dependencias;
    const lote = await correcciones.lote(solicitud.ordenId, { bloquear: true });
    if (!lote) throw new RecursoNoEncontrado('El lote');
    const pendiente = await correcciones.pendienteDelLote(lote.ordenId);
    if (pendiente) throw new YaHayCorreccionPendiente(pendiente.numero);
    const { lineas } = await this.revisor.revisar(operador, {
      ...{ lote, pedidas: solicitud.productos, boletaArchivoId: null, bloquear: false },
    });
    const { numero, anio } = await correlativos.siguiente(RECURSO_DE_CORRECCIONES, await reloj.hoy(operador));
    const id = Identificador.nuevo().valor;
    await correcciones.agregar({
      ...{ id, empresaId: operador.empresaId, ordenId: lote.ordenId, anio, numero },
      ...{ motivo: solicitud.motivo, comprobacion: solicitud.comprobacion },
      ...{ claveDeCaptura: solicitud.claveDeCaptura, huellaDeCaptura: huella },
      loteAnotadoPor: lote.anotadoPor ?? operador.usuarioId,
      renglones: lineas
        .filter((l) => aCantidad(l.producto.buena) !== aCantidad(l.buenaNueva))
        .map((l) => ({
          ...{ productoDeOrdenId: l.producto.productoDeOrdenId, cantidadAnterior: l.producto.buena },
          ...{ cantidadCorrecta: l.buenaNueva, diferenciaEnBase: deCantidadConSigno(l.diferencia) },
        })),
    });
    return id;
  }

  private anotarEnAuditoria(id: string, guardada: object) {
    return this.dependencias.auditoria.registrar({
      ...{ recurso: RECURSO_DE_CORRECCIONES, registroId: id, accion: 'crear' as const },
      anterior: guardada,
    });
  }
}

export const deCantidadConSigno = (valor: bigint) => (valor < 0n ? `-${deCantidad(-valor)}` : deCantidad(valor));
