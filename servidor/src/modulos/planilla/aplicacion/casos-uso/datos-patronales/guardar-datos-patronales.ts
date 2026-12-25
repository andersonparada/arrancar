import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { validarDatosPatronales } from '../../../dominio/datos-patronales.js';
import type { AvisoDeReservaDeIndemnizacion } from '../../aviso-de-reserva-de-indemnizacion.js';
import type { DatosPatronalesDto, SolicitudDeDatosPatronales } from '../../dto/datos-patronales.dto.js';
import type { RepositorioDeDatosPatronales } from '../../puertos/repositorio-de-datos-patronales.js';
import { dtoDeDatosPatronales, type ConsultaDeTrabajadoresActivos } from './obtener-datos-patronales.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeDatosPatronales;
  auditoria: Auditoria;
  trabajadores: ConsultaDeTrabajadoresActivos;
  reserva: Pick<AvisoDeReservaDeIndemnizacion, 'avisos'>;
}

export class GuardarDatosPatronales {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * Guarda los datos de la empresa; el cambio queda en la auditoría permanente con el antes y el después (decide si
   * la planilla retiene el IGSS).
   * @throws DatosPatronalesInvalidos si no cumplen las reglas del dominio.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeDatosPatronales): Promise<DatosPatronalesDto> {
    const { unidadDeTrabajo, repositorio, auditoria, trabajadores } = this.dependencias;
    const datos = validarDatosPatronales(solicitud);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const antes = dtoDeDatosPatronales(await repositorio.obtener());
      await repositorio.guardar(operador.empresaId, datos);
      const despues = dtoDeDatosPatronales(datos);
      await auditoria.registrar({
        recurso: 'planilla.datos-patronales',
        registroId: operador.empresaId,
        accion: 'corregir',
        anterior: { antes, despues },
      });
      const avisos = await this.dependencias.reserva.avisos(operador);
      return dtoDeDatosPatronales(datos, await trabajadores.hayActivos(), avisos);
    });
  }
}
