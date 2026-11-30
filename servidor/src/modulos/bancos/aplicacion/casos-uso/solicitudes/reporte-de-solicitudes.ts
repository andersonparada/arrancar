import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { aCentavos, deCentavos } from '../../../dominio/centavos.js';
import type { EstadoDeSolicitud } from '../../../dominio/solicitud.js';
import type {
  FilaDelReporteDeSolicitudes,
  FiltroDeSolicitudes,
  ReporteDeSolicitudesDto,
  SolicitudDetalladaDto,
} from '../../dto/solicitud-detallada.dto.js';
import type { ConsultasDeSolicitudes } from '../../puertos/repositorio-de-solicitudes.js';

const MILISEGUNDOS_POR_HORA = 3_600_000;
const ESTADOS: EstadoDeSolicitud[] = ['solicitada', 'aprobada', 'rechazada', 'cancelada'];

/** Horas entre pedirla y resolverla, con un decimal; nulo si sigue pendiente. */
function horasParaResolver({ solicitadaEn, resueltaEn }: SolicitudDetalladaDto): number | null {
  if (!resueltaEn) return null;
  const milisegundos = new Date(resueltaEn).getTime() - new Date(solicitadaEn).getTime();
  return Math.round((Math.max(milisegundos, 0) / MILISEGUNDOS_POR_HORA) * 10) / 10;
}

const aFila = (s: SolicitudDetalladaDto): FilaDelReporteDeSolicitudes => ({
  numero: s.numero,
  anioDeNumero: s.anioDeNumero,
  tipo: s.tipo,
  estado: s.estado,
  fecha: s.fecha,
  cuentaBancariaNombre: s.cuentaBancariaNombre,
  cuentaDestinoNombre: s.cuentaDestinoNombre,
  beneficiario: s.beneficiario,
  monto: s.monto,
  solicitadaPorNombre: s.solicitadaPorNombre,
  solicitadaEn: s.solicitadaEn,
  aprobadores: s.aprobaciones.map((aprobacion) => aprobacion.usuarioNombre),
  resueltaPorNombre: s.resueltaPorNombre,
  resueltaEn: s.resueltaEn,
  horasParaResolver: horasParaResolver(s),
  motivo: s.motivo,
});

function totalesPorEstado(filas: FilaDelReporteDeSolicitudes[]): ReporteDeSolicitudesDto['totales'] {
  return ESTADOS.map((estado) => {
    const delEstado = filas.filter((fila) => fila.estado === estado);
    const centavos = delEstado.reduce((suma, { monto }) => suma + aCentavos(monto), 0);
    return { estado, cantidad: delEstado.length, monto: deCentavos(centavos) };
  });
}

/** «Solicitudes de pago»: cada solicitud con quién la pidió, quién la aprobó y cuánto tardó, y los totales por estado. */
export class ReporteDeSolicitudes {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; consultas: ConsultasDeSolicitudes }) {}

  ejecutar(operador: Operador, filtro: FiltroDeSolicitudes = {}): Promise<ReporteDeSolicitudesDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { solicitudes } = await consultas.listar({ ...filtro, usuarioId: operador.usuarioId });
      const filas = solicitudes.map(aFila);
      return { filas, totales: totalesPorEstado(filas) };
    });
  }
}
