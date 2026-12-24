import { anioConNumero } from '../../../../core/compartido/dominio/numero-con-anio.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type { Activo } from '../../../dominio/activo.js';
import { Baja } from '../../../dominio/baja.js';
import { BajaInvalida, VentaDeControlConComponentesConLibros } from '../../../dominio/errores-de-baja.js';
import { FechaAnteriorAlUltimoTraslado } from '../../../dominio/errores-de-traslado.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { NumeroDeActa } from '../../../dominio/tipos-de-baja.js';
import type { BajaDto, SolicitudDeBaja } from '../../dto/baja.dto.js';
import { exigirMesAbierto, IncisosDeClases } from '../traslados/dependencias-de-traslados.js';
import { cifrasDelActivo } from './cifras-del-activo.js';
import { conCostoFiscal, exigirIvaSegunElRegimen, type CifrasConCostoFiscal } from './costo-fiscal-de-la-venta.js';
import { costosParaRepartir, datosDeBajaDe, datosDelActivo, ventasPorActivo } from './datos-de-baja.js';
import { CORRELATIVO_DE_BAJAS, RECURSO_DE_BAJAS, type DependenciasDeBajas } from './dependencias-de-bajas.js';
import { eventoDeBaja } from './eventos-de-bajas.js';
import { exigirFaltantePropuesto } from './faltante-de-inventario.js';
import { exigirSinOrigenAjeno } from '../../../dominio/origen-de-activo.js';

/** Quien manda es el módulo dueño del activo (su orden `dar_de_baja`): solo él da de baja un activo ajeno. */
export interface OpcionesDeBaja {
  desdeOrigen?: boolean;
}

/** Lo que se calcula de cada activo antes de armar su baja. */
interface ActivoConCifras extends CifrasConCostoFiscal {
  activo: Activo;
}

/**
 * El camino común de dar de baja y de vender: bloquea el activo y sus componentes, congela lo que valían al día de la
 * baja y los da de baja con una sola acta numerada, todo en una transacción (§6.8).
 */
export class RegistradorDeBajas {
  constructor(private readonly dependencias: DependenciasDeBajas) {}

  async ejecutar(operador: Operador, solicitud: SolicitudDeBaja, opciones: OpcionesDeBaja = {}): Promise<BajaDto> {
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { baja, eventos } = await this.registrar(operador, {
        solicitud,
        desdeOrigen: opciones.desdeOrigen ?? false,
      });
      await publicadorEventos.publicar(eventos);
      return baja;
    });
  }

  private async registrar(operador: Operador, pedido: { solicitud: SolicitudDeBaja; desdeOrigen: boolean }) {
    const { solicitud } = pedido;
    const { cierres, correlativos, reloj } = this.dependencias;
    await cierres.bloquear('compartido');
    await exigirMesAbierto(cierres, solicitud.fecha);
    const [original] = await this.dependencias.repositorio.buscarBloqueando([solicitud.activoId]);
    if (!original) throw new RecursoNoEncontrado('El activo');
    if (!pedido.desdeOrigen) exigirSinOrigenAjeno(original);
    await exigirFaltantePropuesto(this.dependencias.consultasDeInventarios, solicitud, original);
    const { numero, anio } = await correlativos.siguiente(CORRELATIVO_DE_BAJAS, solicitud.fecha);
    const acta = { numero, anioDeNumero: anio };
    const eventosDeDivision: EventoDominio[] = [];
    const activos = await this.cargarActivos(operador, { solicitud, acta, eventosDeDivision, original });
    const hoy = await reloj.hoy(operador);
    await exigirIvaSegunElRegimen(this.dependencias, solicitud);
    const calculados = await this.calcular(operador, { activos, solicitud });
    const bajas = await this.darDeBaja(calculados, { solicitud, acta, hoy });
    await this.auditarCostoDelContador(calculados[0]!, bajas[0]!);
    const baja = await this.dependencias.consultasDeBajas.obtener(bajas[0]!.id.valor);
    return { baja, eventos: [...eventosDeDivision, ...(await this.eventosDe(calculados, bajas))] };
  }

  /**
   * El activo pedido (ya bloqueado) y sus componentes vigentes; el principal primero. Si se pide dar de baja menos unidades
   * que las del activo, lo divide (§6.11) y el principal es el activo nuevo; el evento de la división va a `eventosDeDivision`.
   */
  private async cargarActivos(
    operador: Operador,
    pedido: { solicitud: SolicitudDeBaja; acta: NumeroDeActa; eventosDeDivision: EventoDominio[]; original: Activo },
  ): Promise<Activo[]> {
    const { solicitud } = pedido;
    const { repositorio } = this.dependencias;
    const principal = await this.parteADarDeBaja(operador, pedido);
    const componentes = await repositorio.componentesDe([principal.id.valor]);
    const { codigo } = principal.instantanea();
    const conLibros = componentes.some((c) => c.instantanea().tipoDeRegistro === 'activo');
    if (solicitud.causa === 'venta' && principal.instantanea().tipoDeRegistro === 'bien_de_control' && conLibros)
      throw new VentaDeControlConComponentesConLibros(codigo);
    return [principal, ...componentes];
  }

  private async parteADarDeBaja(
    operador: Operador,
    pedido: { solicitud: SolicitudDeBaja; acta: NumeroDeActa; eventosDeDivision: EventoDominio[]; original: Activo },
  ): Promise<Activo> {
    const { solicitud, acta, original } = pedido;
    const { codigo, cantidad: delActivo } = original.instantanea();
    const pedida = solicitud.cantidad ?? delActivo;
    if (pedida > delActivo)
      throw new BajaInvalida(`${codigo} tiene ${delActivo} unidades: no se pueden dar de baja ${pedida}.`);
    if (pedida === delActivo) return original;
    const numero = anioConNumero(acta.anioDeNumero, String(acta.numero).padStart(4, '0'));
    const porFaltante = solicitud.causa === 'faltante_de_inventario';
    const parte = await this.dependencias.separador.separar(operador, {
      origen: original,
      cantidad: pedida,
      fecha: solicitud.fecha,
      motivo: `${porFaltante ? 'Faltante de inventario' : 'Baja parcial'}, acta ${numero}`,
      causa: porFaltante ? 'inventario' : 'baja',
    });
    pedido.eventosDeDivision.push(parte.evento);
    return parte.nuevo;
  }

  private async calcular(operador: Operador, pedido: { activos: Activo[]; solicitud: SolicitudDeBaja }) {
    const { traslados, primerMes } = this.dependencias;
    const regla = await primerMes.paraEmpresa(operador);
    const { solicitud } = pedido;
    const { fecha } = solicitud;
    const componentesConLibros = pedido.activos.some((a, i) => i > 0 && a.instantanea().tipoDeRegistro === 'activo');
    const calculados: ActivoConCifras[] = [];
    for (const [i, activo] of pedido.activos.entries()) {
      const [ultimo] = await traslados.recientesDeActivo(activo.id.valor, 1);
      if (ultimo && fecha < ultimo.fecha)
        throw new FechaAnteriorAlUltimoTraslado(activo.instantanea().codigo, ultimo.fecha);
      activo.exigirPuedeDarseDeBaja();
      const cifras = await cifrasDelActivo(this.dependencias, { activo, fecha, primerMes: regla });
      const esPrincipal = i === 0;
      const conCosto = await conCostoFiscal(this.dependencias, {
        ...{ activo, esPrincipal, solicitud, cifras, componentesConLibros },
      });
      calculados.push({ activo, ...conCosto });
    }
    return calculados;
  }

  /** El costo fiscal que escribió el contador deja rastro: lo que daba la regla, lo que quedó y el motivo. */
  private async auditarCostoDelContador({ costoFiscal, segunLaRegla, cifras }: ActivoConCifras, baja: Baja) {
    if (!segunLaRegla) return;
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_BAJAS,
      registroId: baja.id.valor,
      accion: 'corregir',
      anterior: {
        costoFiscalSegunLaRegla: deCentavos(segunLaRegla.costoFiscalCentavos),
        origenSegunLaRegla: segunLaRegla.origen,
        costoFiscalSostenido: deCentavos(cifras.costoFiscalCentavos),
      },
      motivo: costoFiscal.motivo,
    });
  }

  private async darDeBaja(
    calculados: readonly ActivoConCifras[],
    contexto: { solicitud: SolicitudDeBaja; acta: NumeroDeActa; hoy: string },
  ): Promise<Baja[]> {
    const { repositorio, bajas } = this.dependencias;
    const nuevas = this.registrarTodas(calculados, contexto);
    for (const { activo } of calculados) {
      activo.darDeBaja(contexto.solicitud.fecha);
      await repositorio.guardar(activo);
    }
    await bajas.agregarVarios(nuevas);
    return nuevas;
  }

  /** Una baja por activo: la venta se reparte solo entre los que llevan libros y cada uno valida lo suyo. */
  private registrarTodas(
    calculados: readonly ActivoConCifras[],
    contexto: { solicitud: SolicitudDeBaja; acta: NumeroDeActa; hoy: string },
  ): Baja[] {
    const datos = datosDeBajaDe(contexto.solicitud);
    const partes = calculados.map(({ activo, cifras }) => ({
      tipoDeRegistro: activo.instantanea().tipoDeRegistro,
      costoCentavos: cifras.costoCentavos,
    }));
    const ventas = ventasPorActivo(datos.venta, costosParaRepartir(partes));
    return calculados.map(({ activo, cifras, costoFiscal }, i) => {
      const { id, empresaId, codigo, tipoDeRegistro, fechaDeInicioDeUso } = activo.instantanea();
      const entrada = { empresaId, activoId: id.valor, cifras, costoFiscal, ...contexto.acta };
      const alContexto = { codigoDelActivo: codigo, tipoDeRegistro, fechaDeInicioDeUso, hoy: contexto.hoy };
      const confirmado = (contexto.solicitud.tercerosConfirmados ?? []).includes(codigo);
      const parte = { codigo, tipoDeRegistro, venta: ventas[i]!, esComponente: i > 0, confirmado };
      return Baja.registrar(entrada, datosDelActivo(datos, parte), alContexto);
    });
  }

  private async eventosDe(calculados: readonly ActivoConCifras[], bajas: readonly Baja[]): Promise<EventoDominio[]> {
    const incisos = new IncisosDeClases(this.dependencias.clases);
    const eventos: EventoDominio[] = [];
    for (const [i, { activo }] of calculados.entries())
      eventos.push(
        eventoDeBaja({ activo, baja: bajas[i]!, incisoFiscal: await incisos.de(activo.instantanea().claseId) }),
      );
    return eventos;
  }
}
