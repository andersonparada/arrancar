import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { esDelPasado, pagosPorDevolver, type PagoPorAnular } from '../../../dominio/anulacion-de-venta.js';
import type { DineroDeLaVenta } from '../../apoyo/ventas/dinero-de-la-venta.js';
import { DevolucionDeLaVenta } from '../../apoyo/ventas/dinero-de-la-venta.js';
import type { DependenciasDeTramites } from '../../apoyo/ventas/tramites/dependencias-de-tramites.js';
import { situacionDeLaCertificada } from '../../apoyo/ventas/tramites/situacion-de-la-certificada.js';
import { esCertificadaPorElCertificador } from '../../../dominio/anulacion-de-venta-con-factura.js';
import type { DatosParaAnularVentaDto } from '../../dto/anulacion-de-venta.dto.js';
import { ingredientesSinRepetir } from '../../apoyo/por-descargar/ingredientes-sin-repetir.js';
import { CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';
import type { VentaParaAnular } from '../../puertos/puertos-de-ventas.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { PERMISO_ANULAR_TURNO_CERRADO } from '../../apoyo/ventas/anulacion/ejecucion-de-la-anulacion.js';

/** Lo que la ficha dice antes de pedir el motivo y las credenciales: permiso, turno, aceptación y destino de cada pago. */
export class ObtenerDatosParaAnularVenta extends CasoDeUsoConFuncion<
  string,
  DatosParaAnularVentaDto,
  AsignacionesDelUsuario
> {
  readonly requisito = segunLaOperacion('Saber cómo se anula una venta no exige ninguna función');

  private readonly devolucion: DevolucionDeLaVenta;

  constructor(private readonly dependencias: DependenciasDeTramites) {
    super(dependencias.guardia);
    this.devolucion = new DevolucionDeLaVenta(dependencias);
  }

  protected override antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    return this.dependencias.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
  }

  /** @throws RecursoNoEncontrado */
  protected async correr(
    operador: Operador,
    ventaId: string,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<DatosParaAnularVentaDto> {
    const venta = await this.dependencias.ventas.bloquearParaAnular(ventaId);
    if (!venta) throw new RecursoNoEncontrado('La venta');
    const dinero = await this.devolucion.preparar(venta);
    const hoy = await this.dependencias.reloj.hoy(operador);
    const delPasado = esDelPasado(venta, dinero.pagos, hoy);
    return {
      delPasado,
      faltaPermiso: delPasado && !tienePermiso(asignaciones, PERMISO_ANULAR_TURNO_CERRADO),
      ...(await this.turnoDeLaDevolucion(operador, { venta, dinero })),
      ...salidasDe(venta, dinero),
      ingredientesAlMomento: await this.ingredientesDe(operador, venta),
      efectivoNoAlcanza: await this.efectivoNoAlcanza(venta, { dinero, hoy }),
      conBancos: await this.dependencias.cartera.entorno.bancosActivo(operador),
      ...(esCertificadaPorElCertificador(venta) && {
        certificada: await situacionDeLaCertificada(this.dependencias, operador, venta),
      }),
    };
  }

  private async ingredientesDe(operador: Operador, { hechasAlMomento = [] }: VentaParaAnular) {
    const porLinea = await this.dependencias.produccion.ingredientesDe(operador, hechasAlMomento);
    return ingredientesSinRepetir([...porLinea.values()].flat());
  }

  /** Solo se dice sí o no, y sobre lo que esta venta cobró: no deja deducir el saldo. */
  private async efectivoNoAlcanza(
    venta: VentaParaAnular,
    { dinero, hoy }: { dinero: DineroDeLaVenta; hoy: string },
  ): Promise<boolean> {
    const efectivo = dinero.pagos.filter((pago) => pago.esEfectivo).reduce((suma, p) => suma + p.montoCentavos, 0);
    if (venta.claseDeCaja !== 'directa' || efectivo === 0) return false;
    return (await this.dependencias.dinero.saldosAl(hoy)).efectivoCentavos < efectivo;
  }

  private async turnoDeLaDevolucion(
    operador: Operador,
    { venta, dinero }: { venta: VentaParaAnular; dinero: DineroDeLaVenta },
  ) {
    const necesitaTurno = venta.claseDeCaja !== 'directa' && dinero.salidas.length > 0;
    const turnoId = (necesitaTurno && dinero.turno?.id.valor) || null;
    const funciones = await this.dependencias.paraVender.funciones();
    return {
      ...{ necesitaTurno, turnoId, cajaEncendida: funciones?.caja ?? false },
      responsable: turnoId ? await this.otroResponsable(operador, turnoId) : null,
    };
  }

  private async otroResponsable(operador: Operador, turnoId: string) {
    const turno = await this.dependencias.consultasDeTurnos.obtener(turnoId);
    if (turno.responsableId === operador.usuarioId) return null;
    return { id: turno.responsableId, nombre: turno.responsable };
  }
}

const destinoDe = (pago: PagoPorAnular, directa: boolean) => {
  if (directa) return 'se_entrega' as const;
  return pago.estadoDelTurno === 'cerrado' ? ('se_devuelve' as const) : ('deja_de_contar' as const);
};

function salidasDe(venta: VentaParaAnular, { pagos }: DineroDeLaVenta) {
  const directa = venta.claseDeCaja === 'directa';
  const devueltos = directa ? pagos : pagosPorDevolver(pagos);
  return {
    esDirecta: directa,
    pideReferencia: devueltos.some((pago) => !pago.esEfectivo),
    devuelveCheque: devueltos.some((pago) => pago.esCheque),
    pagos: pagos.map((pago) => ({
      pagoId: pago.id,
      esCheque: pago.esCheque,
      referencia: pago.referencia ?? null,
      bancoDelCheque: pago.bancoDelCheque ?? null,
      medioId: pago.medioId,
      medio: pago.medio,
      esEfectivo: pago.esEfectivo,
      monto: deCentavos(pago.montoCentavos),
      destino: destinoDe(pago, directa),
    })),
  };
}
