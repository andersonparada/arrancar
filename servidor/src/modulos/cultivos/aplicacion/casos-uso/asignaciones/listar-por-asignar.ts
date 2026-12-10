import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { BandejaPorAsignarDto, FiltrosPorAsignar, VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import { AVISO_SIN_FACTURA } from '../../../dominio/avisos-de-asignacion.js';
import { exigirCostos, type DependenciasDeAsignaciones } from './dependencias-de-asignaciones.js';

export class ListarPorAsignar {
  constructor(private readonly dependencias: DependenciasDeAsignaciones) {}

  /**
   * La bandeja: las líneas de compra y los egresos de Bancos sin factura que todavía tienen algo por asignar, sin los
   * pagos de jornales. Cada parte se ofrece solo si su módulo está activo y el operador puede verlo (S-2); la otra
   * viene vacía y `ofrece` lo dice. Es dinero: además de la ruta, exige `costos.ver`.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   */
  ejecutar(
    operador: Operador,
    entrada: { filtros: FiltrosPorAsignar; vista: VistaDeAsignaciones },
  ): Promise<BandejaPorAsignarDto> {
    const { unidadDeTrabajo, porAsignar } = this.dependencias;
    const { filtros, vista } = entrada;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(vista);
      const ofrece = { libro: vista.libro === 'permitido', bancos: vista.bancos === 'permitido' };
      return {
        lineas: ofrece.libro ? await porAsignar.lineas(filtros) : [],
        movimientos: ofrece.bancos ? await porAsignar.movimientos(filtros) : [],
        ofrece,
        avisoSinFactura: AVISO_SIN_FACTURA,
      };
    });
  }
}
