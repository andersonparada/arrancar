import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { planDeSalidaParaOtroModulo } from '../../../dominio/salida-para-otro-modulo.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import { eventoDeSalida, type DatosParaEventos } from '../../kardex/eventos-del-kardex.js';
import { RegistroConOrigen } from '../../kardex/registro-con-origen.js';
import type { RenglonesResueltos } from '../../kardex/resolutor-de-renglones.js';

type Datos = OrdenesEntreModulos['inventarios.registrar_salida_para_otro_modulo']['datos'];

/**
 * La orden `inventarios.registrar_salida_para_otro_modulo` (INV-GA): saca de la bodega lo que consume otro módulo (las
 * medicinas y el alimento de Ganadería) como una salida por consumo con destino `otro_modulo`, al costo del método.
 * Responde su costo y el de cada renglón; es idempotente por origen (ver `RegistroConOrigen`) y publica
 * `inventarios.salida_registrada`, con el concepto de gasto si se envió, para que Contabilidad la lleve a gasto.
 * @throws RecursoNoEncontrado si el concepto, la localidad o el departamento no existen.
 */
export class RegistrarSalidaParaOtroModulo extends RegistroConOrigen<Datos> {
  constructor(dependencias: DependenciasDelKardex) {
    super(dependencias, 'salida_por_consumo');
  }

  protected override async revisarOrden(orden: Datos): Promise<void> {
    await this.dependencias.catalogos.exigirReferencias({
      conceptoDeGastoId: orden.conceptoDeGastoId ?? null,
      localidadId: orden.localidadId ?? null,
      departamentoId: orden.departamentoId ?? null,
    });
  }

  protected override eventosDelDocumento(datos: DatosParaEventos): EventoDominio[] {
    return [eventoDeSalida(datos)];
  }

  protected planDe(orden: Datos, resueltos: RenglonesResueltos) {
    return planDeSalidaParaOtroModulo({
      fecha: orden.fecha,
      bodegaId: orden.bodegaId,
      origen: orden.origen,
      observaciones: orden.observaciones ?? null,
      conceptoDeGastoId: orden.conceptoDeGastoId ?? null,
      localidadId: orden.localidadId ?? null,
      departamentoId: orden.departamentoId ?? null,
      renglones: resueltos.renglones,
    });
  }
}
