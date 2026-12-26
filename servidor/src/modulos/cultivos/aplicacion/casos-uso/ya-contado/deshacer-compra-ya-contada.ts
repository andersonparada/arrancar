import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { CompraYaContada } from '../../../dominio/compra-ya-contada.js';
import { CompraYaContadaDeshecha } from '../../../dominio/eventos-de-ya-contado.js';
import type { VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import type { CompraYaContadaDto } from '../../dto/compra-ya-contada.dto.js';
import { exigirCostos } from '../asignaciones/dependencias-de-asignaciones.js';
import { datosDeEventoDeYaContado, type DependenciasDeYaContado } from './dependencias-de-ya-contado.js';
import { segunElLibro, sinElDocumento } from './recorte-del-libro.js';

type Entrada = { id: string; motivo: string; vista: Pick<VistaDeAsignaciones, 'verCostos' | 'libro'> };

export class DeshacerCompraYaContada {
  constructor(private readonly dependencias: DependenciasDeYaContado) {}

  /**
   * Deshace la marca: la compra vuelve a la bandeja, se anuncia (Contabilidad hace la contraria) y queda en la auditoría
   * como estaba, sin el número del documento ni el proveedor: la auditoría la lee quien ve costos, no solo el Libro de
   * compras. La respuesta se recorta igual que la lista. La fecha es la mayor entre hoy, la de la compra y el inicio de la empresa. Vale con el ciclo cerrado.
   * @throws SinPermisoDeCostos, RecursoNoEncontrado, CompraYaContadaYaDeshecha o CompraYaContadaInvalida.
   */
  ejecutar(operador: Operador, entrada: Entrada): Promise<CompraYaContadaDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      const marca = await repositorio.buscarBloqueando(Identificador.desde(entrada.id));
      if (!marca) throw new RecursoNoEncontrado('La marca');
      const anterior = await consultas.obtener(entrada.id);
      const fecha = await this.fecha(operador, marca);
      marca.anular({ fecha, motivo: entrada.motivo });
      await repositorio.guardarAnulacion(marca);
      await this.avisar(marca, fecha);
      await auditoria.registrar({
        recurso: 'cultivos.compras-ya-contadas',
        registroId: entrada.id,
        accion: 'anular',
        anterior: sinElDocumento(anterior),
        motivo: entrada.motivo.trim(),
      });
      return segunElLibro(await consultas.obtener(entrada.id), entrada.vista);
    });
  }

  private async fecha(operador: Operador, marca: CompraYaContada): Promise<string> {
    const hoy = await this.dependencias.reloj.hoy(operador);
    const inicio = await this.dependencias.fechaDeInicio.obtener(operador);
    const { fechaDelOrigen } = marca.instantanea();
    return [hoy, fechaDelOrigen, inicio ?? ''].reduce((mayor, fecha) => (fecha > mayor ? fecha : mayor));
  }

  private async avisar(marca: CompraYaContada, fecha: string): Promise<void> {
    const { consultas, publicadorDeEventos } = this.dependencias;
    const documento = await consultas.documentoDe(marca.instantanea().documentoDeCompraId);
    const datos = { ...datosDeEventoDeYaContado(marca, documento), fecha };
    await publicadorDeEventos.publicar([new CompraYaContadaDeshecha(datos)]);
  }
}
