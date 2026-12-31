import { tieneIdentificacion } from '../../../../dominio/identificacion-del-saldo.js';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { tipoDeNotaDe, type CaminoDeDevolucion } from '../../../../dominio/camino-de-devolucion.js';
import type { DevolverConCertificadorDto } from '../../../dto/devolucion-de-venta.dto.js';
import type { DatosDeLaDevolucion, TramiteFel } from '../../../puertos/puertos-de-tramites-fel.js';
import { tienePermiso } from '../../../tiene-permiso.js';
import { fichaDeLaVentaSinNombre, notaYaAnotada } from './piezas-de-la-preparacion.js';
import { caminoDeLaVenta, type VentaPorEncaminar } from './camino.js';
import { PERMISO_DE_DINERO_FUERA_DE_PLAZO, type DependenciasDeDevolverConCertificador } from './dependencias.js';

/** La nota que ya salió de la devolución que falta terminar; `null` si no hay ninguna. */
export async function notaPorCompletarDe(dependencias: DependenciasDeDevolverConCertificador, ventaId: string) {
  const tramite = await dependencias.tramites.vivoDeLaVenta<DatosDeLaDevolucion>(ventaId);
  if (tramite?.estado !== 'por_completar' || tramite.clase !== 'devolver') return null;
  return notaYaAnotada(dependencias, tramite);
}

/** Lo que falta de una devolución con su nota ya certificada. */
function porCompletarDe(tramite: TramiteFel<DatosDeLaDevolucion> | null) {
  if (tramite?.estado !== 'por_completar') return null;
  return { porQueFalta: tramite.porQueFalta, lineas: tramite.datos.solicitud.lineas };
}

/** Lo del plazo y del tipo de nota: certificada ya no se puede deshacer, así que se avisa antes. */
async function avisosAntesDePedirla(
  { anulaciones, reloj }: DependenciasDeDevolverConCertificador,
  operador: Operador,
  { documentoDeLibroId, tipoDte }: { documentoDeLibroId: string; tipoDte: 'NCRE' | 'NABN' },
): Promise<string[]> {
  const nota = { documentoId: documentoDeLibroId, tipoDte, fechaEmision: await reloj.hoy(operador) };
  return (await anulaciones.avisosDeLaNota(operador, nota)).avisos;
}

/** Sin ficha; o, fuera de plazo, con una ficha genérica que no dice a quién se le debe. */
async function sinClienteParaElSaldo(
  dependencias: DependenciasDeDevolverConCertificador,
  venta: VentaPorEncaminar['venta'],
  camino: CaminoDeDevolucion,
): Promise<boolean> {
  if (venta.clienteId === null) return true;
  return camino === 'extemporanea' && fichaDeLaVentaSinNombre(dependencias, venta);
}

async function fichaSinIdentificacion(
  { clientes }: DependenciasDeDevolverConCertificador,
  { clienteId }: VentaPorEncaminar['venta'],
): Promise<boolean> {
  const ficha = clienteId ? await clientes.ficha(clienteId) : null;
  return ficha !== null && !tieneIdentificacion(ficha);
}

/** Lo que la pantalla de devolución necesita saber de una venta que facturó el certificador. */
export async function devolverConCertificadorDe(
  dependencias: DependenciasDeDevolverConCertificador,
  datos: VentaPorEncaminar & { asignaciones: AsignacionesDelUsuario },
): Promise<DevolverConCertificadorDto> {
  const { venta, asignaciones } = datos;
  const { tramites, certificaciones } = dependencias;
  const vivo = await tramites.vivoDeLaVenta<DatosDeLaDevolucion>(venta.id);
  const tramite = vivo?.clase === 'devolver' ? vivo : null;
  const factura = (await certificaciones.buscar(venta.certificacionId!))!;
  const camino = tramite ? 'nota_del_certificador' : await caminoDeLaVenta(dependencias, datos);
  const tipoDeNota = tipoDeNotaDe(factura.tipoDte);
  const porPedir = camino === 'nota_del_certificador' && !tramite;
  const nota = { documentoDeLibroId: factura.documentoDeLibroId!, tipoDte: tipoDeNota };
  return {
    camino,
    tipoDeNota,
    avisos: porPedir ? await avisosAntesDePedirla(dependencias, datos.operador, nota) : [],
    puedeEntregarDinero: tienePermiso(asignaciones, PERMISO_DE_DINERO_FUERA_DE_PLAZO),
    sinCliente: await sinClienteParaElSaldo(dependencias, venta, camino),
    fichaSinIdentificacion: await fichaSinIdentificacion(dependencias, venta),
    porCompletar: porCompletarDe(tramite),
    esperando: tramite?.estado === 'en_tramite',
  };
}
