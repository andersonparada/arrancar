import { sql } from 'drizzle-orm';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LineaLeidaPorAsignar, MovimientoPorAsignarDto } from '../../aplicacion/dto/asignacion.dto.js';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import type { ConsultasDeReportes } from '../../aplicacion/puertos/reportes.js';
import { BolsaDeLaLocalidadDrizzle } from './bolsa-de-la-localidad.drizzle.js';
import { ConsultasDeReportesDeCampo } from './consultas-de-reportes-de-campo.drizzle.js';
import { ConsultasDeReportesDeCostos } from './consultas-de-reportes-de-costos.drizzle.js';
import { deterioroPorDestino } from './deterioro-por-destino.sql.js';
import { ConsultasDeReportesDeLotes } from './consultas-de-reportes-de-lotes.drizzle.js';
import { ConsultasDeRentabilidad } from './consultas-de-rentabilidad.drizzle.js';
import { ConsultasPorAsignarDrizzle } from './consultas-por-asignar.drizzle.js';
import { unoPorUno } from '../../../core/compartido/aplicacion/concurrencia.js';

const filaDeLinea = (linea: LineaLeidaPorAsignar): FilaDeReporte => ({
  origen: 'Libro de compras',
  fecha: linea.fecha,
  documento: linea.documento,
  tercero: linea.proveedorNombre,
  concepto: linea.conceptoNombre,
  porAsignar: linea.porAsignar,
});

const filaDeMovimiento = (movimiento: MovimientoPorAsignarDto): FilaDeReporte => ({
  origen: 'Bancos',
  fecha: movimiento.fecha,
  documento: movimiento.referencia ?? '',
  tercero: movimiento.beneficiario ?? movimiento.cuentaNombre,
  concepto: movimiento.conceptoNombre,
  porAsignar: movimiento.porAsignar,
});

/** Los reportes de §13 como una sola puerta: cada grupo lee lo suyo, siempre con la seguridad del operador. */
export class ConsultasDeReportesDrizzle implements ConsultasDeReportes {
  private readonly costos = new ConsultasDeReportesDeCostos();
  private readonly lotes = new ConsultasDeReportesDeLotes();
  private readonly ganancia = new ConsultasDeRentabilidad();
  private readonly campo = new ConsultasDeReportesDeCampo();
  private readonly porAsignar = new ConsultasPorAsignarDrizzle();
  private readonly bolsa = new BolsaDeLaLocalidadDrizzle();

  hojaPorRubro = this.costos.hojaPorRubro;
  produccionPorCiclo = this.costos.produccionPorCiclo;
  movimientoDeActivos = this.costos.movimientoDeActivos;
  cultivosEnProceso = this.costos.cultivosEnProceso;
  deterioroPorDestino = deterioroPorDestino;
  rentabilidad = this.ganancia.rentabilidad;
  rentabilidadPorParcela = this.ganancia.rentabilidadPorParcela;
  hayVentasDeLotes = this.ganancia.hayVentasDeLotes;
  manoDeObraEnVariacion = this.ganancia.manoDeObraEnVariacion;
  cicloDelReporte = this.ganancia.cicloDelReporte;
  laboresDelDia = this.campo.laboresDelDia;
  ciclosAbiertosConCosechaVendida = this.lotes.ciclosAbiertosConCosechaVendida;
  balanceDeProduccion = this.lotes.balanceDeProduccion;
  salidasSinDocumento = this.lotes.salidasSinDocumento;
  ventasDeControlSinRegularizar = this.lotes.ventasDeControlSinRegularizar;
  ventasPorDescargar = this.lotes.ventasPorDescargar;
  recibidoTrasElCierre = this.lotes.recibidoTrasElCierre;
  conciliacionDeInsumos = this.campo.conciliacionDeInsumos;
  jornales = this.campo.jornales;
  jornalesSinIgss = this.campo.jornalesSinIgss;
  perdidas = this.campo.perdidas;
  rendimientos = this.campo.rendimientos;
  rendimientosPorParcela = this.campo.rendimientosPorParcela;
  otrasSalidasDeInsumos = this.campo.otrasSalidasDeInsumos;
  registroDeAplicaciones = this.campo.registroDeAplicaciones;
  cosechasEnCarencia = this.campo.cosechasEnCarencia;

  /** Lo del Libro de compras y de Bancos que el período dejó sin cargar a ningún ciclo ni a la bolsa. */
  async lineasSinAsignar(
    { desde, hasta }: FiltroDeReporte,
    ofrece: { libro: boolean; bancos: boolean },
  ): Promise<FilaDeReporte[]> {
    const lineas = ofrece.libro ? await this.porAsignar.lineas({ desde, hasta }) : [];
    const movimientos = ofrece.bancos ? await this.porAsignar.movimientos({ desde, hasta }) : [];
    return [...lineas.map(filaDeLinea), ...movimientos.map(filaDeMovimiento)];
  }

  /** El saldo de la bolsa común de cada localidad con ciclos que el usuario ve, al final del período. */
  async bolsasDeLasLocalidades({ hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
    const { rows } = await transaccionEnCurso().execute<{ id: string; nombre: string }>(sql`
      select l.id, l.nombre from empresas.localidades l
       where exists (select 1 from cultivos.ciclos c where c.localidad_id = l.id) order by l.nombre`);
    return unoPorUno(rows, async ({ id, nombre }) => ({
      localidad: nombre,
      saldo: deCentavos(await this.bolsa.saldoCentavos(id, hasta)),
    }));
  }
}
