import { UnidadDeTrabajoEnMemoria } from '../../core/compartido/pruebas/dobles-compartidos.js';
import { AnularImpresion } from '../aplicacion/casos-uso/impresion/anular-impresion.js';
import {
  AbrirDocumentoDeImpresion,
  ListarImpresiones,
  ObtenerFolios,
} from '../aplicacion/casos-uso/impresion/consultar-impresiones.js';
import type { DependenciasDeImpresion } from '../aplicacion/casos-uso/impresion/dependencias-de-impresion.js';
import { GenerarCopiaDeLibro } from '../aplicacion/casos-uso/impresion/generar-copia-de-libro.js';
import { GuardarHabilitacion } from '../aplicacion/casos-uso/impresion/guardar-habilitacion.js';
import { ImprimirLibroEnDefinitivo } from '../aplicacion/casos-uso/impresion/imprimir-libro-en-definitivo.js';
import type { PartidaDelDiarioDto } from '../aplicacion/dto/reporte.dto.js';
import type { SolicitudDeLibro } from '../dominio/impresion/libros.js';
import { armarEscenarioDeCierre, operador } from './escenario-de-cierre.soporte.js';
import {
  DocumentosDePdfEnMemoria,
  FoliosEnMemoria,
  GeneradorDePdfFalso,
  IdentidadFija,
  ImpresionesEnMemoria,
  LectorDeLibrosFijo,
  PuenteFija,
} from './dobles-de-impresion.js';

export { operador };

/** Los casos de uso de la impresión de libros sobre dobles en memoria; «hoy» es el 29 de septiembre de 2026. */
export async function armarEscenarioDeImpresion() {
  const base = await armarEscenarioDeCierre();
  const folios = new FoliosEnMemoria();
  const impresiones = new ImpresionesEnMemoria();
  const lector = new LectorDeLibrosFijo();
  const generador = new GeneradorDePdfFalso();
  const documentos = new DocumentosDePdfEnMemoria();
  const puente = new PuenteFija();
  const inicio = (await base.inicios.obtener())!;
  inicio.marcarIniciada({ en: new Date(), por: operador.usuarioId, modulos: [] });
  await base.inicios.guardar(inicio);
  const dependencias: DependenciasDeImpresion = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria: base.auditoria,
    reloj: base.reloj,
    documentos,
    inicios: base.inicios,
    periodos: base.periodos,
    folios,
    impresiones,
    lector,
    generador,
    identidad: new IdentidadFija(),
    puente,
  };
  return {
    ...base,
    folios,
    impresiones,
    lector,
    generador,
    documentos,
    puente,
    imprimir: new ImprimirLibroEnDefinitivo(dependencias),
    copia: new GenerarCopiaDeLibro(dependencias),
    anular: new AnularImpresion(dependencias),
    listarImpresiones: new ListarImpresiones(dependencias),
    abrir: new AbrirDocumentoDeImpresion(dependencias),
    obtenerFolios: new ObtenerFolios(dependencias),
    habilitar: new GuardarHabilitacion(dependencias),
  };
}

export type EscenarioDeImpresion = Awaited<ReturnType<typeof armarEscenarioDeImpresion>>;

/** Deja cerrados los meses 1 a `hasta` de 2026 (y el 13 si se pide). */
export async function cerrarMeses(escenario: EscenarioDeImpresion, hasta: number, con13 = false) {
  const claves = Array.from({ length: hasta }, (_, i) => ({ ejercicio: 2026, mes: i + 1 }));
  if (con13) claves.push({ ejercicio: 2026, mes: 13 });
  await escenario.periodos.asegurarMeses(claves);
  for (const clave of claves) {
    await escenario.periodos.marcarCerrado(clave, {
      usuarioId: operador.usuarioId,
      ahora: new Date(),
      revision: null,
      motivo: null,
    });
  }
}

export const solicitudDelDiario = (cambios: Partial<SolicitudDeLibro> = {}): SolicitudDeLibro => ({
  libro: 'diario',
  ejercicio: 2026,
  desdeMes: 1,
  hastaMes: 3,
  modo: 'detallado',
  ...cambios,
});

/** Una partida del Diario con `lineas` líneas de Q1.00 (la mitad al Debe y la mitad al Haber). */
export function partidaDelDiario(numero: number, lineas = 2): PartidaDelDiarioDto {
  return {
    id: `p${numero}`,
    numero,
    numeroDeDiario: numero,
    fecha: '2026-01-15',
    mes: 1,
    tipo: 'diario',
    anulada: false,
    glosa: `Partida ${numero}`,
    total: '1.00',
    lineas: Array.from({ length: lineas }, (_, i) => ({
      numero: i + 1,
      cuentaId: `c${i}`,
      cuentaCodigo: `1.1.0${i}`,
      cuentaNombre: `Cuenta ${i}`,
      debe: i % 2 === 0 ? '1.00' : '0.00',
      haber: i % 2 === 0 ? '0.00' : '1.00',
      descripcion: null,
    })),
  };
}
