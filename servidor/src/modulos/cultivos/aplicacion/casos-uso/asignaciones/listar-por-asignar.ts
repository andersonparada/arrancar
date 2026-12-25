import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ofertaDeYaContado } from '../../../dominio/reglas-de-ya-contado.js';
import type {
  BandejaPorAsignarDto,
  FiltrosPorAsignar,
  LineaPorAsignarDto,
  VistaDeAsignaciones,
} from '../../dto/asignacion.dto.js';
import { AVISO_SIN_FACTURA } from '../../../dominio/avisos-de-asignacion.js';
import type { ConfiguracionDeYaContado, ConsultasDeComprasYaContadas } from '../../puertos/compras-ya-contadas.js';
import { exigirCostos, type DependenciasDeAsignaciones } from './dependencias-de-asignaciones.js';

/** Lo que la bandeja mira para ofrecer «ya está contado». */
export interface OfertaEnLaBandeja {
  configuracion: Pick<ConfiguracionDeYaContado, 'meses'>;
  consultas: Pick<ConsultasDeComprasYaContadas, 'ciclosConSaldo'>;
}

export class ListarPorAsignar {
  constructor(
    private readonly dependencias: DependenciasDeAsignaciones,
    private readonly yaContado: OfertaEnLaBandeja,
  ) {}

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
        lineas: ofrece.libro ? await this.lineas(operador, filtros) : [],
        movimientos: ofrece.bancos ? await porAsignar.movimientos(filtros) : [],
        ofrece,
        avisoSinFactura: AVISO_SIN_FACTURA,
      };
    });
  }

  /** Cada línea dice además si se puede marcar como «ya contada» (CU-5g). */
  private async lineas(operador: Operador, filtros: FiltrosPorAsignar): Promise<LineaPorAsignarDto[]> {
    const { porAsignar, fechaDeInicio } = this.dependencias;
    const lineas = await porAsignar.lineas(filtros);
    const empresa = {
      inicio: await fechaDeInicio.obtener(operador),
      meses: await this.yaContado.configuracion.meses(operador),
      haySaldos: (await this.yaContado.consultas.ciclosConSaldo()).length > 0,
    };
    return lineas.map((linea) => ({ ...linea, yaContado: ofertaDeYaContado(linea.fecha, empresa) }));
  }
}
