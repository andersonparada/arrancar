import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosDeBancarizacion, type AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { ConstanciaDeEntrega, RetiroDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import { CustodioSinAlcance } from '../../../dominio/pagos/errores-de-pago.js';
import { exigirCustodio } from '../../../dominio/pagos/reglas-de-retiro.js';
import type { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import type { EntregaDeAnticipo } from '../../../dominio/entregas/datos-de-entrega.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { RECURSO_DE_DESCUENTOS } from '../descuentos/dependencias-de-descuentos.js';
import { AnticipoSinEntregaPendiente } from '../descuentos/errores-de-anticipos.js';
import { publicarAnticipoPagado } from '../descuentos/eventos-de-anticipos.js';
import { dejarRastroDeRegistroYPago } from '../descuentos/separacion-del-anticipo.js';
import { exigirMontosParaPagar, fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import {
  registroYPaga,
  retiroYAnticipoParaModificar,
  type AnticipoDelRetiro,
  type DependenciasDeEntregas,
} from './dependencias-de-entregas.js';

type Datos = AnticipoDelRetiro & { constancia: ConstanciaDeEntrega; vista: VistaDeMontos };

interface Entrega {
  retiro: RetiroDePlanilla;
  descuento: DescuentoProgramado;
  antes: DescuentoDto;
  montoCentavos: number;
  asignada: EntregaDeAnticipo;
}

/**
 * El custodio entrega el efectivo de un anticipo asignado a su retiro, con firma o huella: desde ahora está vigente y se
 * descuenta. Publica `planilla.anticipo_pagado` con la forma `efectivo_de_retiro` en la misma transacción (§37.20).
 */
export class EntregarAnticipoDeRetiro {
  constructor(private readonly dependencias: DependenciasDeEntregas) {}

  /**
   * @throws MontosSinPermiso, RetiroNoAbierto, SoloElCustodioEntrega, AnticipoSinEntregaPendiente, CustodioSinAlcance,
   *   PeriodoContableCerrado, QuienRegistroNoPagaElAnticipo y CustodioRegistroElAnticipo.
   */
  ejecutar(operador: Operador, datos: Datos): Promise<{ advertencias: AvisoDePago[] }> {
    exigirMontosParaPagar(datos.vista);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const entrega = await this.revisar(operador, datos);
      const { antes, retiro } = entrega;
      const conflicto = await registroYPaga(this.dependencias, { operador, antes, retiro, accion: 'entregar' });
      const fecha = await fechaDeOperacion(this.dependencias, operador, null);
      await this.entregar(operador, { entrega, fecha, constancia: datos.constancia });
      await this.informar(operador, { entrega, fecha });
      const advertencias = await this.avisos(entrega, fecha);
      if (conflicto) {
        const { auditoria } = this.dependencias;
        advertencias.push(await dejarRastroDeRegistroYPago(auditoria, { operador, creado: antes }));
      }
      return { advertencias };
    });
  }

  private async revisar(operador: Operador, datos: Datos): Promise<Entrega> {
    const bloqueados = await retiroYAnticipoParaModificar(this.dependencias, datos);
    const { retiro, antes } = bloqueados;
    exigirCustodio(retiro, operador.usuarioId);
    const asignada = await this.dependencias.entregas.vigenteDe(antes.id);
    if (asignada?.retiroId !== retiro.id || asignada.entregadoEn !== null) throw new AnticipoSinEntregaPendiente();
    if (!(await this.dependencias.custodios.puedeEntregar(operador.usuarioId, [], [antes.id]))) {
      throw new CustodioSinAlcance();
    }
    return { ...bloqueados, asignada };
  }

  private async entregar(
    operador: Operador,
    datos: { entrega: Entrega; fecha: string; constancia: ConstanciaDeEntrega },
  ): Promise<void> {
    const { entrega, fecha, constancia } = datos;
    const { entregas, descuentos } = this.dependencias;
    await entregas.marcar(entrega.asignada.id, {
      entregadoEn: new Date(),
      entregadoPor: operador.usuarioId,
      constancia,
    });
    entrega.descuento.pagar({
      forma: 'efectivo_de_retiro',
      fecha,
      movimientoId: null,
      pagador: null,
      pagadoPor: entrega.asignada.asignadaPor,
    });
    await descuentos.guardar(entrega.descuento);
  }

  private async informar(operador: Operador, datos: { entrega: Entrega; fecha: string }): Promise<void> {
    const { entrega, fecha } = datos;
    const { auditoria, consultasDeDescuentos, eventos, bancos } = this.dependencias;
    const { antes, montoCentavos } = entrega;
    await auditoria.registrar({
      recurso: RECURSO_DE_DESCUENTOS,
      registroId: antes.id,
      accion: 'entregar',
      anterior: antes,
    });
    const pago = { forma: 'efectivo_de_retiro' as const, fecha, movimientoId: null, pagador: null, pagadoPor: null };
    const pagado = { pago, constancia: null, avisos: [], advertencias: [] };
    await publicarAnticipoPagado(
      { eventos, bancos, consultas: consultasDeDescuentos },
      { operador, creado: antes, pagado, montoCentavos, retiroId: entrega.retiro.id },
    );
  }

  private async avisos(entrega: Entrega, fecha: string): Promise<AvisoDePago[]> {
    const { politicas, consultasDeDescuentos } = this.dependencias;
    const nombre = (await consultasDeDescuentos.nombreDelTrabajador(entrega.antes.trabajadorId)) ?? '';
    const umbral = await politicas.umbralDeBancarizacion(fecha);
    return avisosDeBancarizacion([{ nombre, montoCentavos: entrega.montoCentavos }], umbral);
  }
}
