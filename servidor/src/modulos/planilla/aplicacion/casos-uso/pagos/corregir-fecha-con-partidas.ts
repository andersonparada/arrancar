import { anioConNumero } from '../../../../core/compartido/dominio/numero-con-anio.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConstanciaDeEntrega, PagoDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import { fechaEnPalabras, type ConstanciaCorregida } from '../../../dominio/pagos/correccion-de-pago.js';
import type { CorreccionEnLaGlosa, EntregaConservada } from '../../puertos/puertos-de-pagos.js';
import { armarElPago, reservarElPago } from './armado-del-pago.js';
import { RECURSO_DE_PAGOS, type DependenciasDePagos } from './dependencias-de-pagos.js';
import { fichaParaAuditar } from './ficha-del-pago.js';
import { aQuienSeEntrego } from './pagar-sin-banco.js';
import { RegistradorDePagos } from './registrador-de-pagos.js';

export interface FechaPorCorregir {
  pago: PagoDePlanilla;
  fecha: string;
  pagador: string;
  constancias: ConstanciaCorregida[];
  motivo: string;
}

/** Las marcas de entrega de las personas que siguen en el pago, con la firma o huella ya corregida. */
function entregasDe({ pago, constancias }: FechaPorCorregir): Map<string, EntregaConservada> {
  const corregidas = new Map<string, ConstanciaDeEntrega>(constancias.map((c) => [c.reciboId, c.constancia]));
  return new Map(
    pago.recibos
      .filter((r) => r.vigente && r.entregadoEn !== null)
      .map((r) => [
        r.reciboId,
        { en: r.entregadoEn!, por: r.entregadoPor!, constancia: corregidas.get(r.reciboId) ?? r.constancia! },
      ]),
  );
}

/**
 * «Corregir el pago» cuando nada lo impide: la reversa del pago y de su salida lleva la fecha original, y el pago nuevo
 * y la suya, el día en que de verdad se entregó. Todo en la transacción en curso, con el turno del dinero ya tomado.
 */
export class CorregirFechaConPartidas {
  private readonly registrador: RegistradorDePagos;

  constructor(private readonly dependencias: DependenciasDePagos) {
    this.registrador = new RegistradorDePagos(dependencias);
  }

  /** @returns el pago nuevo. Lo que rechace quien guarda el dinero deshace todo. */
  async ejecutar(operador: Operador, datos: FechaPorCorregir): Promise<PagoDePlanilla> {
    const { pago, fecha } = datos;
    const glosa = {
      numero: pago.numero,
      anio: pago.anio,
      entregadoEl: fecha,
    };
    await this.anularElAnterior(operador, datos, glosa);
    const nuevo = await this.registrarElNuevo(operador, datos, glosa);
    await this.reponerLaSalida(operador, { anterior: pago, nuevo });
    return nuevo;
  }

  private async anularElAnterior(
    operador: Operador,
    { pago, motivo }: FechaPorCorregir,
    correccion: CorreccionEnLaGlosa,
  ): Promise<void> {
    const { pagos, auditoria, eventos, consultas } = this.dependencias;
    const anterior = await fichaParaAuditar(this.dependencias, pago);
    await pagos.anular(pago.id, { fecha: pago.fecha, motivo });
    const vigentes = pago.recibos.filter((r) => r.vigente).map((r) => r.reciboId);
    await this.registrador.actualizarPlanillas(await consultas.planillasDe(vigentes), false);
    await auditoria.registrar({ recurso: RECURSO_DE_PAGOS, registroId: pago.id, accion: 'anular', anterior, motivo });
    const anulacion = { fechaDeAnulacion: pago.fecha, anulacionEnBancos: null };
    await eventos.publicar([await this.registrador.eventoDeAnulacion(operador, pago, { ...anulacion, correccion })]);
  }

  private async registrarElNuevo(
    operador: Operador,
    datos: FechaPorCorregir,
    correccion: CorreccionEnLaGlosa,
  ): Promise<PagoDePlanilla> {
    const { pago, fecha, pagador, motivo } = datos;
    const ids = pago.recibos.filter((r) => r.vigente).map((r) => r.reciboId);
    const recibos = await this.dependencias.consultas.recibosPorPagar(ids);
    const reservado = await reservarElPago(this.dependencias, fecha);
    const nuevo = await armarElPago(this.dependencias, {
      ...{ reservado, recibos },
      pago: { forma: 'efectivo_sin_banco', fecha, pagador },
    });
    return this.registrador.guardar(operador, {
      ...nuevo,
      entregasConservadas: entregasDe(datos),
      reemplazo: { pagoAnteriorId: pago.id, usuarioId: operador.usuarioId, motivo },
      glosa: correccion,
    });
  }

  private async reponerLaSalida(
    operador: Operador,
    { anterior, nuevo }: { anterior: PagoDePlanilla; nuevo: PagoDePlanilla },
  ): Promise<void> {
    const { consultas, dineroGuardado } = this.dependencias;
    const personas = nuevo.recibos.map(({ trabajadorId }) => trabajadorId);
    const nombres = await consultas.nombresDeTrabajadores(personas);
    const numero = anioConNumero(anterior.anio, anterior.numero);
    await dineroGuardado.reponer(operador, {
      pagoAnteriorId: anterior.id,
      motivo: `Corrige el pago ${numero}: se entregó el ${fechaEnPalabras(nuevo.fecha)}`,
      salida: {
        pagoDePlanillaId: nuevo.id,
        fecha: nuevo.fecha,
        montoCentavos: nuevo.montoCentavos,
        entregadoA: aQuienSeEntrego(personas.map((id) => nombres.get(id) ?? '')),
      },
    });
  }
}
