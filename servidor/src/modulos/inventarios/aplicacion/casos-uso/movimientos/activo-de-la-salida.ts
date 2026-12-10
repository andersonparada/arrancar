import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ACTIVO_DADO_DE_BAJA, ACTIVO_NO_EN_CONSTRUCCION, SIN_ACTIVO } from '../../../dominio/errores-de-activo-fijo.js';
import { CLASE_DE_COSTO_SEGUN_EL_USO } from '../../../dominio/documento.js';
import type { PlanDeDocumento } from '../../../dominio/plan-de-documento.js';
import type { ActivosFijosDeInventarios } from '../../puertos/activos-fijos-de-inventarios.js';
import type { ResultadoDeRegistro } from '../../kardex/registrador-de-documento.js';

/** Lo que una salida a obra o a mantenimiento hace con el activo de Activos fijos (§4.3, INV-AF). */
export class ActivoDeLaSalida {
  constructor(private readonly activosFijos: ActivosFijosDeInventarios) {}

  /**
   * Antes de guardar: el activo existe y sirve al destino (en construcción para obra o uso propio, no dado de baja
   * para mantenimiento). Las salidas a otros destinos no lo tocan.
   * @throws ActivoDeSalidaInvalido si no.
   */
  async exigirValido(operador: Operador, plan: PlanDeDocumento): Promise<void> {
    if (!plan.activoFijoId) return;
    const activo = await this.activosFijos.obtenerActivo(operador, plan.activoFijoId);
    if (!activo) throw SIN_ACTIVO();
    if (plan.destino === 'obra_de_activo_fijo' && activo.estado !== 'en_construccion') {
      throw ACTIVO_NO_EN_CONSTRUCCION(activo.codigo);
    }
    if (activo.estado === 'dado_de_baja') throw ACTIVO_DADO_DE_BAJA(activo.codigo);
  }

  /**
   * Después de guardar, una salida a obra le da su costo al activo en la misma transacción (el mantenimiento es gasto: no
   * le suma nada). Una salida de costo cero no manda nada: un costo no puede ser cero.
   */
  async llevarElCosto(
    operador: Operador,
    datos: { plan: PlanDeDocumento; registro: ResultadoDeRegistro },
  ): Promise<void> {
    const { plan, registro } = datos;
    if (plan.destino !== 'obra_de_activo_fijo' || !plan.activoFijoId) return;
    const montoCentavos = registro.movimientos.reduce(
      (suma, m) => suma + Number(m.costoTotal < 0n ? -m.costoTotal : m.costoTotal),
      0,
    );
    if (montoCentavos === 0) return;
    await this.activosFijos.recibirCosto(operador, {
      activoId: plan.activoFijoId,
      documentoDeInventarioId: registro.documento.id,
      fecha: plan.fecha,
      montoCentavos,
      claseDeCosto: CLASE_DE_COSTO_SEGUN_EL_USO[plan.usoDeLaObra ?? 'material_de_obra'],
    });
  }
}
